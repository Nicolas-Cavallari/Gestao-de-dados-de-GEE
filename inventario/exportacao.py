import json
from collections import defaultdict
from decimal import Decimal
from io import BytesIO

from django.db.models import Q
from openpyxl import Workbook
from openpyxl.cell import WriteOnlyCell
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils.cell import get_column_letter

from .configuracao import CAMPOS_EVENTOS, CAMPOS_INVENTARIO, CAMPOS_MATRIZ, CAMPOS_RESPONSAVEIS, FREQUENCIAS
from .models import Comprovante, Decisao, ItemEsperado, Lote, Registro
from .normalizacao import cabecalho, rotulo_mes
from .planilhas import CAMPOS_COLETA, CAMPOS_REVISAO, texto_excel
from .servicos import IDENTIFICACAO_REVISAO
from .validacao import MATRIZ, SITUACAO, VERSAO, prazo_do_item, vigentes


ROTULOS_STATUS = dict(ItemEsperado.Situacao.choices)
CORES_STATUS = {
    SITUACAO.APROVADO: "DBF1E3",
    SITUACAO.VERIFICADO: "EEF5F1",
    SITUACAO.PENDENTE: "FFF0D2",
    SITUACAO.FALTANTE: "FCE7E4",
    SITUACAO.AGUARDANDO: "EEF0F2",
    SITUACAO.NAO_APLICAVEL: "EEF0F2",
}
FREQUENCIA_NOME = {intervalo: nome.capitalize() for nome, intervalo in FREQUENCIAS.items()}
ROTULOS_TIPO = {
    "medido": "Medido", "estimado": "Estimado", "zero": "Zero", "nao_aplicavel": "Não se aplica", "informado": "Informado",
}
CABECALHO = PatternFill("solid", fgColor="173C30")
ALTERNADO = PatternFill("solid", fgColor="F2F7F4")
CLARO = Font(color="FFFFFF", bold=True)
COR_TEXTO = Font(color="1F322C")


def cabecalhos(campos):
    return [nomes[0] for nomes in campos.values()]


def conteudo(livro):
    buffer = BytesIO()
    livro.save(buffer)
    buffer.seek(0)
    return buffer


def planilha(livro, nome, colunas, linhas, larguras=None, *, filtros=True):
    aba = livro.create_sheet(nome)
    aba.sheet_view.showGridLines = False
    aba.freeze_panes = "A2"
    larguras = larguras or [max(15, min(35, len(coluna) + 4)) for coluna in colunas]
    for indice, largura in enumerate(larguras, 1):
        aba.column_dimensions[get_column_letter(indice)].width = largura
    ultima = 1
    aba.append([celula(aba, valor, 1) for valor in colunas])
    for ultima, valores in enumerate(linhas, 2):
        aba.append([celula(aba, valor, ultima) for valor in valores])
    if filtros:
        aba.auto_filter.ref = f"A1:{get_column_letter(len(colunas))}{ultima}"
    return aba


def celula(aba, valor, linha):
    if isinstance(valor, str):
        valor = texto_excel(valor)
    cel = WriteOnlyCell(aba, value=valor)
    if isinstance(valor, str):
        # Qualquer texto do cliente permanece texto, inclusive quando começa com "=".
        cel.data_type = "s"
    if linha == 1:
        cel.fill, cel.font = CABECALHO, CLARO
    else:
        if isinstance(valor, str) and valor in ROTULOS_STATUS.values():
            status = next(chave for chave, rotulo in ROTULOS_STATUS.items() if rotulo == valor)
            cel.fill = PatternFill("solid", fgColor=CORES_STATUS[status])
        elif linha % 2 == 0:
            cel.fill = ALTERNADO
        cel.font = COR_TEXTO
    cel.alignment = Alignment(vertical="center", wrap_text=True)
    if isinstance(valor, Decimal):
        cel.number_format = "#,##0.############"
    return cel


def linhas_de_campos(campos, dados):
    return ([linha.get(campo) for campo in campos] for linha in dados)


def modelo_configuracao(dados=None):
    dados = dados or {}
    livro = Workbook(write_only=True)
    planilha(livro, "Leia-me", ["Aba", "Preenchimento"], [
        ("Inventário", "Use um nome único na empresa e meses no formato AAAA-MM. O dia limite é do mês seguinte."),
        ("Matriz", "Uma linha por unidade, fonte e ativo. Use Ativo vazio para totais consolidados."),
        ("Matriz", "Separe aliases com |. Use Mensal, Trimestral ou Anual. A vigência inicial é o primeiro mês esperado."),
        ("Matriz", "Aplique Sim/Não e justifique fontes que não se aplicam. O limite de desvio aceita 25% ou 0,25."),
        ("Matriz", "Defina a unidade padrão, o documento exigido e o escopo preliminar. Recarga requer kg e tipo de gás."),
        ("Responsáveis", "Use o papel Envia, Esclarece, Revisa ou Substituto. Unidade e fonte podem ficar vazias para todos."),
        ("Eventos", "Informe datas de início e fim (AAAA-MM-DD) para férias ou paradas cuja justificativa se aplique à série."),
    ], [24, 110], filtros=False)
    for nome, campos, chave in (
        ("Inventário", CAMPOS_INVENTARIO, "inventario"), ("Matriz", CAMPOS_MATRIZ, "regras"),
        ("Responsáveis", CAMPOS_RESPONSAVEIS, "responsabilidades"), ("Eventos", CAMPOS_EVENTOS, "eventos"),
    ):
        planilha(livro, nome, cabecalhos(campos), linhas_de_campos(campos, dados.get(chave, [])))
    return conteudo(livro)


def modelo_coleta(inventario):
    livro = Workbook(write_only=True)
    planilha(livro, "Leia-me", ["Inventário", "Preenchimento"], [
        (inventario.nome, "Mantenha a identificação do item e preencha quantidade, unidade de medida e os dados de origem."),
        ("Evidência", "Informe a referência de um documento preservado no seu arquivo interno, sem inserir links externos."),
        ("Tipo de evidência", "Use Primária, Documental ou Registro manual quando a referência estiver disponível."),
        ("Tipo do valor", "Use Medido, Estimado ou Zero. Para estimativa, descreva o método. Zero explícito significa sem atividade."),
        ("Recarga", "Preencha OS, equipamento do serviço, gás e kg recuperados quando houver uma recarga positiva."),
        ("Arquivo parcial", "Exclua as linhas que não fazem parte deste envio. Use valores em vez de fórmulas."),
    ], [32, 105], filtros=False)
    itens = ItemEsperado.objects.filter(regra__inventario=inventario).filter(
        Q(aplicabilidade_revisada=True) | Q(aplicabilidade_revisada__isnull=True, regra__aplicavel=True)
    ).select_related("regra")
    responsabilidades = list(inventario.responsabilidades.all())

    def linhas():
        for item in itens:
            regra = item.regra
            pessoas = vigentes(responsabilidades, item, "envia")
            yield {
                "unidade": regra.unidade, "fonte": regra.fonte, "periodo": item.periodo.strftime("%Y-%m"),
                "medida": regra.medida, "ativo": regra.ativo, "departamento": regra.departamento,
                "remetente": pessoas[0].pessoa if len(pessoas) == 1 else "",
            }

    planilha(livro, "Coleta", cabecalhos(CAMPOS_COLETA), linhas_de_campos(CAMPOS_COLETA, linhas()))
    return conteudo(livro)


def modelo_revisao(inventario):
    livro = Workbook(write_only=True)
    planilha(livro, "Leia-me", ["Ação", "Quando usar"], [
        ("Documentar", "Informe campos de evidência ou corrija os metadados de comprovação do valor."),
        ("Confirmar", "Justifique um alerta de contexto. Use a revisão do portal para anexar o comprovante exigido em desvios."),
        ("Selecionar", "Escolha um registro da duplicidade. Os demais serão arquivados com a mesma justificativa."),
        ("Arquivar", "Retire um registro incorreto. Use Editar lançamento no portal para corrigir quantidade, mês, unidade ou fonte."),
        ("Aprovar", "Confirme que o registro verificado foi revisado. A aprovação exige uma única linha ativa e nenhuma pendência."),
        ("Como preencher", "Copie a chave Registro da planilha organizada ou da tela de detalhe. Preencha a ação e a justificativa."),
        ("Versão", "Mantenha a aba Inventário. Se houve novo envio, baixe outro modelo antes de submeter suas decisões."),
    ], [26, 115], filtros=False)
    planilha(livro, "Inventário", cabecalhos(IDENTIFICACAO_REVISAO), [(str(inventario.id), inventario.versao)], [45, 16])
    planilha(livro, "Revisão", cabecalhos(CAMPOS_REVISAO), [], [42, 20, 50] + [24] * (len(CAMPOS_REVISAO) - 3))
    return conteudo(livro)


def registros_aprovados(livro, inventario):
    registros = Registro.objects.filter(
        lote__inventario=inventario, item__situacao=SITUACAO.APROVADO, aprovado=True, arquivado=False,
    ).select_related("item__regra", "comprovante_atual").defer("comprovante_atual__conteudo").order_by("item__periodo", "item__regra_id")

    def linhas():
        for r in registros.iterator(chunk_size=500):
            regra = r.item.regra
            campos = r.campos["dados"] | r.revisao
            yield (str(r.id), regra.unidade, r.item.periodo, regra.fonte, regra.ativo, regra.escopo or "A confirmar",
                   Decimal(r.quantidade), r.medida, ROTULOS_TIPO.get(r.tipo_valor, r.tipo_valor), r.qualidade,
                   campos.get("evidencia"), campos.get("tipo_evidencia"), campos.get("ordem_servico"),
                   campos.get("gas") or regra.gas,
                   campos.get("recuperado"), campos.get("metodo_estimativa"),
                   campos.get("equipamento_servico"), r.remetente, r.recebido_em,
                   str(r.comprovante_atual_id) if r.comprovante_atual_id else None,
                   r.comprovante_atual.sha256 if r.comprovante_atual_id else None)

    planilha(livro, "Dados aprovados", [
        "Registro", "Unidade", "Mês", "Fonte", "Ativo", "Escopo preliminar", "Quantidade", "Unidade de medida",
        "Tipo do valor", "Evidência A–E", "Referência do documento", "Tipo de evidência", "Ordem de serviço", "Refrigerante",
        "kg recuperados", "Método da estimativa", "Equipamento da OS", "Enviado por", "Recebido em",
        "Chave do comprovante", "SHA-256 do comprovante",
    ], linhas())


def dados_organizados(livro, inventario, itens):
    registros = Registro.objects.filter(lote__inventario=inventario).select_related(
        "item__regra"
    ).defer("original").order_by("item__periodo", "item__regra__unidade", "item__regra__fonte", "aba", "linha")

    def linhas():
        for r in registros.iterator(chunk_size=500):
            item = r.item
            regra = item.regra if item else None
            dados = r.campos["dados"]
            campos = dados | r.revisao
            leitura = r.campos.get("leitura", {})
            situacao = "Arquivado" if r.arquivado else (
                "Linha auxiliar" if leitura.get("auxiliar") else "Quarentena" if item is None else
                "Aplicabilidade divergente" if not item.aplicavel and r.tipo_valor != "nao_aplicavel" else
                ROTULOS_STATUS[item.situacao]
            )
            yield (str(r.id), r.id_original or None, regra.unidade if regra else campos.get("unidade"),
                   r.periodo, regra.fonte if regra else campos.get("fonte"), regra.ativo if regra else campos.get("ativo"),
                   campos.get("departamento") or (regra.departamento if regra else ""),
                   (regra.escopo or "A confirmar") if regra else "A confirmar",
                   leitura.get("quantidade_original", dados.get("quantidade")), leitura.get("medida_original", dados.get("medida")),
                   Decimal(r.fator) if r.fator else None, Decimal(r.quantidade) if r.quantidade else None, r.medida,
                   situacao, ROTULOS_TIPO.get(r.tipo_valor, r.tipo_valor), r.qualidade, campos.get("evidencia"),
                   campos.get("tipo_evidencia"), campos.get("ordem_servico"), campos.get("equipamento_servico"),
                   campos.get("gas") or (regra.gas if regra else None), campos.get("recuperado"),
                   campos.get("metodo_estimativa"), r.remetente, r.canal, r.recebido_em,
                   (r.recebido_em - prazo_do_item(item.periodo, inventario.prazo)).days
                   if r.recebido_em and item and not inventario.inferido else None,
                   campos.get("observacao"), r.aba, r.linha, str(r.lote_id), leitura.get("colunas", {}).get("quantidade"),
                   str(r.comprovante_atual_id) if r.comprovante_atual_id else None, r.revisao.get("id"))
        for item in itens:
            if item.quantidade_registros == 0:
                regra = item.regra
                yield (None, None, regra.unidade, item.periodo, regra.fonte, regra.ativo, regra.departamento,
                       regra.escopo or "A confirmar", None, None, None, None, regra.medida, ROTULOS_STATUS[item.situacao])

    planilha(livro, "Dados organizados", [
        "Registro", "ID original", "Unidade", "Mês", "Fonte", "Ativo", "Departamento", "Escopo preliminar",
        "Quantidade original", "Unidade original", "Fator", "Quantidade padronizada", "Unidade padrão",
        "Situação", "Tipo do valor", "Evidência A–E", "Referência do documento", "Tipo de evidência", "Ordem de serviço",
        "Equipamento da OS", "Refrigerante", "kg recuperados", "Método da estimativa", "Enviado por", "Canal",
        "Recebido em", "Dias em relação ao prazo", "Observação do cliente", "Aba original", "Linha original", "Lote",
        "Coluna da quantidade", "Chave do comprovante", "ID informado na revisão",
    ], linhas())


def inconsistencias(livro, inventario):
    def linhas():
        achados = inventario.achados.select_related("aberto_em", "encerrado_em").defer(
            "aberto_em__original", "encerrado_em__original"
        ).order_by("encerrado_em__versao", "codigo", "unidade", "periodo")
        for achado in achados.iterator(chunk_size=500):
            encerrado = achado.encerrado_em
            yield (
                achado.codigo, achado.titulo, achado.get_gravidade_display(), "Encerrado" if encerrado else "Atual",
                achado.unidade, achado.periodo, achado.fonte,
                ", ".join(f"{r['aba']}!{r.get('coluna', '')}{r['linha']} (ID {r['id_original'] or '—'})"
                          for r in achado.referencias),
                achado.descricao, achado.acao, achado.tratamento, achado.aberto_em.versao,
                encerrado.versao if encerrado else None, achado.aberto_em.versao_motor,
            )
    planilha(livro, "Inconsistências", [
        "Regra", "Ocorrência", "Gravidade", "Status", "Unidade", "Mês", "Fonte", "Linhas na origem",
        "Diagnóstico", "Próxima ação", "Tratamento", "Versão de abertura", "Versão de encerramento", "Motor",
    ], linhas(), [12, 32, 14, 16, 24, 15, 32, 50, 62, 62, 32, 20, 22, 12])


def completude(livro, inventario, itens):
    meses = inventario.competencias()
    por_regra = defaultdict(dict)
    for item in itens:
        por_regra[item.regra_id][item.periodo] = item

    def linhas():
        for itens_regra in por_regra.values():
            r = next(iter(itens_regra.values())).regra
            yield [r.unidade, r.fonte, r.ativo, *[
                ROTULOS_STATUS[itens_regra[m].situacao] if m in itens_regra else "—" for m in meses
            ]]
    planilha(livro, "Completude", ["Unidade", "Fonte", "Ativo", *[rotulo_mes(m) for m in meses]], linhas(),
             [26, 32, 23] + [19] * len(meses))


def historico(livro, inventario):
    def linhas():
        for lote in inventario.lotes.defer("original").select_related("usuario").order_by("versao"):
            yield ("Revisão" if lote.tipo == Lote.Tipo.REVISAO_WEB else "Importação",
                   lote.versao, str(lote.id), lote.criado_em.isoformat(), lote.usuario.username,
                   lote.get_tipo_display(), f"{lote.nome} · {lote.linhas} linha(s)",
                   None, None, lote.sha256)
        decisoes = Decisao.objects.filter(lote__inventario=inventario).select_related("lote__usuario").defer("lote__original")
        for d in decisoes.iterator(chunk_size=500):
            yield ("Decisão", d.lote.versao, str(d.registro_id), d.lote.criado_em.isoformat(),
                   "Sistema" if d.automatica else d.lote.usuario.username, d.acao, d.motivo,
                   json.dumps(d.anterior, ensure_ascii=False), json.dumps(d.posterior, ensure_ascii=False), None)
    planilha(livro, "Histórico", [
        "Tipo", "Versão", "Chave", "Data e hora", "Autor", "Ação", "Justificativa ou arquivo",
        "Estado anterior", "Estado posterior", "SHA-256 do arquivo",
    ], linhas(), [16, 12, 40, 29, 21, 25, 60, 50, 50, 68])


def comprovantes(livro, inventario):
    documentos = Comprovante.objects.filter(lote__inventario=inventario).select_related("lote__usuario").defer(
        "conteudo", "lote__original",
    )
    planilha(livro, "Comprovantes", [
        "Comprovante", "Registro", "Arquivo", "SHA-256", "Versão", "Anexado por", "Data e hora",
    ], ((str(d.id), str(d.registro_id), d.nome, d.sha256, d.lote.versao, d.lote.usuario.username,
         d.lote.criado_em.isoformat()) for d in documentos.iterator(chunk_size=500)), [40, 40, 36, 68, 12, 23, 29])


def dados_originais(livro, inventario):
    registros = Registro.objects.filter(lote__inventario=inventario).order_by("lote__versao", "aba", "linha")
    campos = {cabecalho(nome): chave for chave, nomes in CAMPOS_COLETA.items() for nome in nomes}

    def linhas():
        for r in registros.iterator(chunk_size=500):
            dados = {campos.get(cabecalho(nome)): valor for nome, valor in r.original}
            yield [str(r.id), str(r.lote_id), r.aba, r.linha, *[dados.get(campo) for campo in CAMPOS_COLETA],
                   json.dumps(r.original, ensure_ascii=False), json.dumps(r.campos.get("leitura", {}), ensure_ascii=False)]
    planilha(livro, "Dados originais", [
        "Registro", "Lote", "Aba", "Linha", *cabecalhos(CAMPOS_COLETA), "Células preservadas (JSON)", "Mapeamento (JSON)",
    ], linhas())


def parametros(livro, inventario):
    def linhas():
        yield ("Inventário", inventario.abordagem, "")
        if not inventario.inferido:
            yield ("Prazo de entrega", inventario.prazo, "Dia limite do mês seguinte à competência.")
        yield ("Motor", VERSAO, "Os códigos abaixo identificam regras determinísticas.")
        yield ("Evidência", "Premissa didática D9" if inventario.demonstracao else "Conforme matriz",
               "Na demonstração, conversões e recargas continuam exigindo comprovação.")
        for r in inventario.regras.all():
            criterios = [
                f"Documento — {r.evidencia or 'a definir'}", f"Escopo — {r.escopo or 'a confirmar'}",
                "Aplicável" if r.aplicavel else "Não se aplica",
                "Aceita zero" if r.permite_zero else "Zero requer revisão",
            ]
            if r.desvio is not None:
                criterios.append(f"Limite de desvio de {r.desvio:.1%}")
            criterios.extend(v for v in (r.justificativa, r.justificativa_escopo, r.gas) if v)
            yield (
                f"{r.unidade} · {r.fonte}" + (f" · {r.ativo}" if r.ativo else ""),
                f"{r.medida} · {FREQUENCIA_NOME[r.intervalo]} · {rotulo_mes(r.inicio)} a {rotulo_mes(r.fim)}",
                " · ".join(criterios),
            )
        for r in inventario.responsabilidades.all():
            yield (f"Responsável · {r.pessoa}", f"{r.papel} · {r.unidade or 'Todas as unidades'} · {r.fonte or 'Todas as fontes'}",
                   f"{rotulo_mes(r.inicio)} a {rotulo_mes(r.fim)}")
        for e in inventario.eventos.all():
            yield (f"Evento · {e.unidade or 'Todas as unidades'}", e.descricao, f"{e.inicio:%d/%m/%Y} a {e.fim:%d/%m/%Y}")
        yield from ((codigo, titulo, "") for codigo, titulo in MATRIZ.items())
    planilha(livro, "Parâmetros", ["Parâmetro", "Valor", "Critério"], linhas(), [48, 54, 100])


def exportar_inventario(inventario, somente_aprovados=False):
    livro = Workbook(write_only=True)
    if somente_aprovados:
        registros_aprovados(livro, inventario)
        return conteudo(livro)
    itens = list(ItemEsperado.objects.filter(regra__inventario=inventario).select_related("regra"))
    totais = defaultdict(int)
    for item in itens:
        totais[item.situacao] += 1
    planilha(livro, "Resumo", ["Indicador", "Valor", "Critério"], [
        ("Empresa", inventario.empresa.nome, ""),
        ("Inventário", inventario.nome, "Período a confirmar" if inventario.inferido and not itens
         else f"{rotulo_mes(inventario.inicio)} a {rotulo_mes(inventario.fim)}"),
        ("Versão do inventário", inventario.versao, f"Motor {VERSAO}"),
        ("Itens identificados" if inventario.inferido else "Itens esperados", sum(totais.values()) - totais[SITUACAO.NAO_APLICAVEL],
         "Combinações observadas no arquivo." if inventario.inferido else "Combinações marcadas como aplicáveis."),
        ("Pendências", totais[SITUACAO.FALTANTE] + totais[SITUACAO.PENDENTE], "Itens esperados faltantes ou em revisão."),
        ("Aguardando envio", totais[SITUACAO.AGUARDANDO], "Itens previstos no momento da análise."),
        ("Aptos para revisão", totais[SITUACAO.VERIFICADO], "Verificações automáticas concluídas."),
        ("Aprovados", totais[SITUACAO.APROVADO], "Revisados e aprovados por um administrador."),
        ("Linhas recebidas", Registro.objects.filter(lote__inventario=inventario).count(), "Inclui versões arquivadas."),
        ("Linhas fora da matriz", Registro.objects.filter(lote__inventario=inventario, item__isnull=True, arquivado=False,
                                                          campos__leitura__auxiliar__isnull=True).count(),
         "Consulte as ocorrências no relatório."),
        ("Uso dos dados", "Dados de atividade", "A conferência metodológica e o cálculo de emissões ocorrem fora do portal."),
    ], [28, 34, 82], filtros=False)
    dados_organizados(livro, inventario, itens)
    inconsistencias(livro, inventario)
    completude(livro, inventario, itens)
    registros_aprovados(livro, inventario)
    parametros(livro, inventario)
    dados_originais(livro, inventario)
    historico(livro, inventario)
    comprovantes(livro, inventario)
    return conteudo(livro)
