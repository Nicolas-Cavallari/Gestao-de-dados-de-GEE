from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import PurePosixPath
from uuid import UUID

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from .comprovantes import MENSAGEM_ANEXAR, comprovante_valido, desvios_conhecidos
from .configuracao import IndiceDeRegras, Leitura, ler_configuracao
from .leitura import competencia, ler_coleta, medida_conhecida
from .models import Achado, Decisao, Evento, Inventario, ItemEsperado, Lote, Registro, RegraDeColeta, Responsabilidade
from .normalizacao import chave, data, mes, meses_entre, quantidade, texto, unidade
from .planilhas import CAMPOS_REVISAO, ErroPlanilha, abre_aba, ler_abas, mapear_linhas, valor_original
from .validacao import METADADOS_REVISAO, SITUACAO, VERSAO, Validador


LIMITE_REGISTROS = 25_000
LIMITE_ARQUIVOS = 120
LIMITE_TOTAL = 100 * 1024 * 1024
ACOES = {"documentar", "confirmar", "arquivar", "selecionar", "aprovar"}
IDENTIFICACAO_REVISAO = {"inventario": ("Chave do inventário",), "versao": ("Versão",)}
CAMPOS_ACHADO = ("gravidade", "titulo", "descricao", "acao", "tratamento", "unidade", "fonte", "periodo", "referencias")
CAMPOS_ATUALIZADOS = ("item", "quantidade", "medida", "fator", "qualidade", "tipo_valor", "revisao",
                      "confirmado", "aprovado", "arquivado", "periodo", "recebido_em",
                      "remetente", "departamento", "canal", "comprovante_atual")
CONTEXTO_ITEM = {"unidade", "fonte", "ativo", "periodo"}
CAMPOS_CONFIRMADOS = {
    "R09": CONTEXTO_ITEM | {"quantidade", "medida", "tipo_valor", "metodo_estimativa"},
    "R10": CONTEXTO_ITEM | {"remetente"},
    "R16": CONTEXTO_ITEM | {"quantidade", "medida"},
    "R21": CONTEXTO_ITEM | {"departamento"},
}


@dataclass(frozen=True)
class Resultado:
    inventario: Inventario
    lote: Lote
    repetido: bool = False


@dataclass(frozen=True)
class Instrucao:
    registro: UUID
    linha: int
    acao: str
    motivo: str
    metadados: dict


def exigir_admin(usuario):
    if not usuario.is_active or not usuario.administra:
        raise PermissionDenied


def mesmo_arquivo(inventario, tipo, arquivo, leitura=""):
    lote = inventario.lotes.defer("original").filter(tipo=tipo, sha256=arquivo.hash, leitura=leitura).first()
    return Resultado(inventario, lote, True) if lote else None


def gravar_lote(inventario, usuario, arquivo, tipo, linhas, leitura=""):
    if tipo != Lote.Tipo.REVISAO_WEB and inventario.lotes.exclude(tipo=Lote.Tipo.REVISAO_WEB).count() >= LIMITE_ARQUIVOS:
        raise ErroPlanilha("O inventário atingiu o limite de arquivos. Solicite a administração do ambiente.")
    total = inventario.lotes.aggregate(total=Sum("tamanho", default=0))["total"]
    if total + len(arquivo.conteudo) > LIMITE_TOTAL:
        raise ErroPlanilha("O inventário atingiu o limite de armazenamento.")
    inventario.versao += 1
    return Lote.objects.create(
        inventario=inventario, usuario=usuario, tipo=tipo, nome=arquivo.nome, sha256=arquivo.hash, leitura=leitura,
        tamanho=len(arquivo.conteudo), original=arquivo.conteudo, linhas=linhas, versao=inventario.versao, versao_motor=VERSAO,
    )


def configurar(arquivo, usuario, *, demonstracao=False):
    exigir_admin(usuario)
    config = ler_configuracao(arquivo)
    with transaction.atomic():
        existente = Inventario.objects.filter(empresa_id=usuario.empresa_id, nome=config.inventario["nome"]).first()
        if existente:
            repetido = mesmo_arquivo(existente, Lote.Tipo.CONFIGURACAO, arquivo)
            if repetido:
                return repetido
            raise ErroPlanilha("Já existe um inventário com esse nome. Use um nome diferente para uma nova configuração.")
        inventario = Inventario.objects.create(empresa_id=usuario.empresa_id, demonstracao=demonstracao, **config.inventario)
        lote = gravar_lote(inventario, usuario, arquivo, Lote.Tipo.CONFIGURACAO, len(config.regras))
        regras = RegraDeColeta.objects.bulk_create([RegraDeColeta(inventario=inventario, **regra) for regra in config.regras])
        ItemEsperado.objects.bulk_create([
            ItemEsperado(regra=regra, periodo=periodo,
                         situacao=SITUACAO.AGUARDANDO if regra.aplicavel else SITUACAO.NAO_APLICAVEL)
            for regra in regras for periodo in meses_entre(regra.inicio, regra.fim, regra.intervalo)
        ])
        Responsabilidade.objects.bulk_create([
            Responsabilidade(inventario=inventario, **r) for r in config.responsabilidades
        ])
        Evento.objects.bulk_create([Evento(inventario=inventario, **evento) for evento in config.eventos])
        inventario.save(update_fields=["versao"])
        return Resultado(inventario, lote)


def preparado(valores, epoca):
    campos = {campo: valor_original(valor) for campo, valor in valores.items()}
    mes_comprovante = mes(valores.get("evidencia_periodo"), epoca)
    if mes_comprovante:
        campos["evidencia_periodo"] = mes_comprovante.isoformat()
    return campos


def registrar_linha(lote, linha, epoca):
    campos = linha.campos
    return Registro(
        lote=lote, aba=linha.aba, linha=linha.numero, coluna=linha.coluna, id_original=texto(campos.get("id"))[:180],
        original=linha.original,
        campos={"dados": preparado(campos, epoca), "invalidos": linha.invalidos, "leitura": linha.leitura or {}},
        periodo=competencia(campos.get("periodo"), epoca=epoca), recebido_em=data(campos.get("recebido"), epoca),
        remetente=texto(campos.get("remetente"))[:180], departamento=texto(campos.get("departamento"))[:120],
        canal=texto(campos.get("canal"))[:80],
    )


def inventario_para_edicao(identificador, usuario):
    try:
        return Inventario.objects.select_for_update().get(id=identificador, empresa_id=usuario.empresa_id)
    except Inventario.DoesNotExist as erro:
        raise PermissionDenied from erro


def inventario_da_planilha(arquivo, usuario):
    titulo = PurePosixPath(arquivo.nome).stem[:100].strip() or "Importação"
    nome = titulo
    existente = set(usuario.empresa.inventarios.filter(nome__startswith=titulo).values_list("nome", flat=True))
    contador = 2
    while nome in existente:
        nome = f"{titulo} ({contador})"
        contador += 1
    hoje = timezone.localdate().replace(day=1)
    return Inventario.objects.create(
        empresa_id=usuario.empresa_id, nome=nome, inicio=hoje, fim=hoje, prazo=10, inferido=True,
        abordagem="Matriz observada nos arquivos. Limite organizacional e frequência a confirmar.",
    )


def atualizar_matriz_observada(inventario, linhas, epoca):
    regras = list(inventario.regras.all())
    existentes = {(r.unidade, r.fonte, r.ativo): r for r in regras}
    indice = IndiceDeRegras([{
        campo: getattr(regra, campo) for campo in ("unidade", "fonte", "ativo", "aliases_unidade", "aliases_fonte", "aliases_ativo")
    } for regra in regras])
    quantidades = defaultdict(Counter)
    meses = defaultdict(set)
    ativos_por_fonte = defaultdict(dict)
    for (local, fonte), ativos in indice.ativos.items():
        ativos_por_fonte[(local, fonte)].update(ativos)
    interpretados = set()
    hoje = timezone.localdate()
    for linha in linhas:
        dados = linha.campos
        if (linha.leitura or {}).get("incerta") or set(linha.invalidos) & {"unidade", "fonte", "ativo", "periodo", "medida"}:
            continue
        local, fonte, ativo = (texto(dados.get(campo)) for campo in ("unidade", "fonte", "ativo"))
        periodo = competencia(dados.get("periodo"), epoca=epoca)
        if periodo and 1900 <= periodo.year and periodo <= hoje:
            interpretados.add(periodo)
        else:
            continue
        if not (0 < len(local) <= 120 and 0 < len(fonte) <= 140 and len(ativo) <= 120):
            continue
        local = indice.unidades.setdefault(chave(local), local)
        fonte = indice.fontes.setdefault(chave(fonte), fonte)
        ativos = ativos_por_fonte[(local, fonte)]
        ativo = ativos.setdefault(chave(ativo), ativo)
        chave_item = (local, fonte, ativo)
        meses[chave_item].add(periodo)
        if medida_conhecida(dados.get("medida")) and not dados.get("conflito_medida"):
            quantidades[chave_item][unidade(dados["medida"])] += 1

    if regras:
        interpretados.update((inventario.inicio, inventario.fim))
    if interpretados:
        inventario.inicio, inventario.fim = min(interpretados), max(interpretados)
    itens = set(ItemEsperado.objects.filter(regra__inventario=inventario).values_list("regra_id", "periodo"))
    novos = []
    for chave_item, periodos in meses.items():
        local, fonte, ativo = chave_item
        regra = existentes.get(chave_item)
        if not regra:
            if not quantidades[chave_item]:
                continue
            ativos = set(ativos_por_fonte[(local, fonte)].values())
            if "" in ativos and len(ativos) > 1:
                continue
            if len(existentes) >= 400:
                break
            medida, _ = quantidades[chave_item].most_common(1)[0]
            regra = RegraDeColeta.objects.create(
                inventario=inventario, unidade=local, fonte=fonte, ativo=ativo, medida=medida,
                inicio=min(periodos), fim=max(periodos), desvio=Decimal("0.50"),
            )
            existentes[chave_item] = regra
        else:
            inicio, fim = min(regra.inicio, *periodos), max(regra.fim, *periodos)
            if (inicio, fim) != (regra.inicio, regra.fim):
                regra.inicio, regra.fim = inicio, fim
                regra.save(update_fields=["inicio", "fim"])
        novos.extend(ItemEsperado(regra=regra, periodo=p) for p in sorted(periodos) if (regra.pk, p) not in itens)
    if len(novos) + len(itens) > 5_000:
        raise ErroPlanilha("A matriz observada excede 5.000 combinações. Divida a coleta entre inventários.")
    ItemEsperado.objects.bulk_create(novos)


def importar_coleta(arquivo, identificador, usuario, orientacao=None):
    exigir_admin(usuario)
    linhas, epoca = ler_coleta(arquivo, orientacao)
    leitura = sha256(json.dumps(orientacao, sort_keys=True).encode()).hexdigest() if orientacao else ""
    with transaction.atomic():
        if identificador:
            inventario = inventario_para_edicao(identificador, usuario)
        else:
            anterior = Lote.objects.select_related("inventario").defer("original").filter(
                inventario__empresa_id=usuario.empresa_id, inventario__inferido=True,
                tipo=Lote.Tipo.COLETA, sha256=arquivo.hash, leitura=leitura,
            ).first()
            if anterior:
                return Resultado(anterior.inventario, anterior, True)
            inventario = inventario_da_planilha(arquivo, usuario)
        repetido = mesmo_arquivo(inventario, Lote.Tipo.COLETA, arquivo, leitura)
        if repetido:
            return repetido
        total = Registro.objects.filter(lote__inventario=inventario).count()
        if total + len(linhas) > LIMITE_REGISTROS:
            raise ErroPlanilha(f"O inventário pode conter até {LIMITE_REGISTROS} registros ao longo das versões.")
        if inventario.inferido:
            atualizar_matriz_observada(inventario, linhas, epoca)
        lote = gravar_lote(inventario, usuario, arquivo, Lote.Tipo.COLETA, len(linhas), leitura)
        Registro.objects.bulk_create([registrar_linha(lote, linha, epoca) for linha in linhas])
        registros = carregar_registros(inventario)
        historico = []
        if orientacao:
            origens_anteriores = set(inventario.lotes.filter(
                tipo=Lote.Tipo.COLETA, sha256=lote.sha256,
            ).exclude(pk=lote.pk).values_list("pk", flat=True))
            reaproveitadas = {(r.aba, r.linha) for r in registros if r.lote_id == lote.pk
                              and not r.campos["leitura"].get("incerta") and not r.campos["leitura"].get("auxiliar")}
            for registro in registros:
                if (registro.lote_id in origens_anteriores and (registro.aba, registro.linha) in reaproveitadas
                        and registro.campos.get("leitura", {}).get("incerta")):
                    anterior = estado(registro)
                    registro.arquivado = True
                    historico.append(decisao(lote, registro, "remapear", "A linha recebeu um novo mapeamento.",
                                             anterior, automatica=True))
        analisar(inventario, lote, registros, historico)
        return Resultado(inventario, lote)


def ler_revisao(arquivo):
    def ler(livro):
        aba_meta = abre_aba(livro, "Inventário")
        metadados = mapear_linhas(aba_meta, IDENTIFICACAO_REVISAO, tuple(IDENTIFICACAO_REVISAO))
        if len(metadados) != 1 or metadados[0].invalidos:
            raise ErroPlanilha("Mantenha a aba Inventário com a chave e a versão do modelo.")
        meta = metadados[0].campos
        versao = quantidade(meta.get("versao"))
        if versao is None or versao < 1 or versao % 1:
            raise ErroPlanilha("A versão do modelo de revisão é inválida.")
        aba = abre_aba(livro, "Revisão")
        linhas = mapear_linhas(aba, CAMPOS_REVISAO, ("id", "acao", "motivo"))
        instrucoes = {}
        for linha in linhas:
            leitura = Leitura(linha, livro.epoch)
            try:
                identificador = UUID(leitura.campo("id", 36, True))
            except ValueError as erro:
                raise ErroPlanilha(f"Revisão, linha {linha.numero}. Use a chave Registro da planilha organizada.") from erro
            if identificador in instrucoes:
                leitura.falhar("Use apenas uma ação por registro em cada arquivo.")
            acao = chave(leitura.campo("acao", 20, True))
            if acao not in ACOES:
                leitura.falhar("Escolha Documentar, Confirmar, Arquivar, Selecionar ou Aprovar.")
            motivo = leitura.campo("motivo", 2000, True)
            revisao = {
                campo: linha.campos[campo] for campo in METADADOS_REVISAO
                if campo in linha.campos and leitura.campo(campo, 1000)
            }
            if acao == "documentar" and not revisao:
                leitura.falhar("Preencha pelo menos um campo complementar ao usar Documentar.")
            if acao == "arquivar" and revisao:
                leitura.falhar("Use a justificativa para registrar o motivo do arquivamento.")
            instrucoes[identificador] = Instrucao(identificador, linha.numero, acao, motivo, preparado(revisao, livro.epoch))
        if not instrucoes:
            raise ErroPlanilha("Inclua ao menos uma decisão na aba Revisão.")
        return texto(meta.get("inventario")), int(versao), instrucoes

    return ler_abas(arquivo, ler)


def carregar_registros(inventario):
    return list(Registro.objects.filter(lote__inventario=inventario, arquivado=False)
                .select_related("comprovante_atual").defer("comprovante_atual__conteudo"))


def estado(registro):
    return {
        "ativo": not registro.arquivado, "aprovado": registro.aprovado, "confirmado": registro.confirmado,
        "quantidade": registro.quantidade, "medida": registro.medida, "complementos": registro.revisao.copy(),
        "item": registro.item_id, "comprovante": str(registro.comprovante_atual_id) if registro.comprovante_atual_id else None,
    }


def decisao(lote, registro, acao, motivo, anterior, linha=None, automatica=False):
    return Decisao(lote=lote, registro=registro, acao=acao, motivo=motivo, anterior=anterior,
                   posterior=estado(registro), linha=linha, automatica=automatica)


def aplicar_alteracoes(registro, alteracoes):
    registro.revisao = registro.revisao | alteracoes
    confirmacoes = registro.revisao.get("confirmacoes", [])
    manter = [codigo for codigo in confirmacoes if not CAMPOS_CONFIRMADOS.get(codigo, set()).intersection(alteracoes)]
    if manter:
        registro.revisao["confirmacoes"] = manter
    else:
        registro.revisao.pop("confirmacoes", None)
    registro.aprovado = registro.confirmado = False


def aplicar_instrucoes(lote, instrucoes, registros):
    por_id = {r.id: r for r in registros}
    por_item = {}
    for registro in registros:
        if registro.item_id:
            por_item.setdefault(registro.item_id, []).append(registro)
    historico = []
    aprovados = set()
    desvios = desvios_conhecidos(lote.inventario)
    if set(instrucoes).difference(por_id):
        raise ErroPlanilha("Uma das chaves de registro não pertence à versão ativa deste inventário.")
    for id_registro, instrucao in instrucoes.items():
        registro = por_id[id_registro]
        anterior = estado(registro)
        acao = instrucao.acao
        if instrucao.metadados:
            aplicar_alteracoes(registro, instrucao.metadados)
        if acao in {"confirmar", "aprovar"} and desvios.exige_comprovante(registro) and not comprovante_valido(registro):
            raise ErroPlanilha(f"Revisão, linha {instrucao.linha}. {MENSAGEM_ANEXAR} Faça a revisão no portal.")
        if acao == "arquivar":
            registro.arquivado, registro.aprovado = True, False
        if acao == "confirmar":
            registro.confirmado = True
        if acao == "aprovar":
            registro.aprovado = True
            aprovados.add(registro.id)
        if acao == "selecionar":
            duplicados = [r for r in por_item.get(registro.item_id, []) if r.id != registro.id and not r.arquivado]
            if not duplicados or any(r.id in instrucoes for r in duplicados):
                raise ErroPlanilha(f"Revisão, linha {instrucao.linha}. Selecione apenas um dos registros ativos da duplicidade.")
            for duplicado in duplicados:
                estado_duplicado = estado(duplicado)
                duplicado.arquivado, duplicado.aprovado = True, False
                historico.append(decisao(
                    lote, duplicado, "arquivar", f"Registro {registro.id} selecionado. {instrucao.motivo}",
                    estado_duplicado, instrucao.linha,
                ))
        historico.append(decisao(lote, registro, acao, instrucao.motivo, anterior, instrucao.linha))
    return historico, aprovados


def importar_revisao(arquivo, identificador, usuario):
    exigir_admin(usuario)
    chave_arquivo, versao, instrucoes = ler_revisao(arquivo)
    with transaction.atomic():
        inventario = inventario_para_edicao(identificador, usuario)
        repetido = mesmo_arquivo(inventario, Lote.Tipo.REVISAO, arquivo)
        if repetido:
            return repetido
        if chave_arquivo != str(inventario.id) or versao != inventario.versao:
            raise ErroPlanilha("O modelo pertence a outro inventário ou está desatualizado. Baixe a revisão da versão atual.")
        registros = carregar_registros(inventario)
        lote = gravar_lote(inventario, usuario, arquivo, Lote.Tipo.REVISAO, len(instrucoes))
        historico, aprovados = aplicar_instrucoes(lote, instrucoes, registros)
        analisar(inventario, lote, registros, historico, aprovados)
        return Resultado(inventario, lote)


def analisar(inventario, lote, registros, historico=None, aprovados=None):
    historico = historico or []
    aprovados = aprovados or set()
    itens = list(ItemEsperado.objects.filter(regra__inventario=inventario).select_related("regra"))
    motor = Validador(
        inventario, itens, [r for r in registros if not r.arquivado],
        list(inventario.responsabilidades.all()), list(inventario.eventos.all()), timezone.localdate(),
    )
    achados, reabertos = motor.executar()
    for registro in registros:
        if registro.id in aprovados and (not registro.item or registro.item.situacao != SITUACAO.APROVADO):
            raise ErroPlanilha(f"O registro {registro.id} ainda tem pendências ou está fora da matriz. A revisão inteira foi mantida em espera.")
    for registro in reabertos:
        anterior = estado(registro)
        registro.aprovado = False
        historico.append(decisao(
            lote, registro, "reabrir", "Uma nova inconsistência impede a aprovação nesta versão.", anterior, automatica=True
        ))
    if historico:
        por_id = {r.id: r for r in registros}
        for entrada in historico:
            entrada.posterior = estado(por_id[entrada.registro_id])
        Decisao.objects.bulk_create(historico)
    if registros:
        Registro.objects.bulk_update(registros, CAMPOS_ATUALIZADOS)
    ItemEsperado.objects.bulk_update(itens, ["situacao", "quantidade_registros"])
    atualizar_achados(inventario, lote, achados)
    inventario.analisado_em = timezone.now()
    inventario.save(update_fields=["versao", "analisado_em", "inicio", "fim"])
    return achados


def atualizar_achados(inventario, lote, achados):
    existentes = {a.chave: a for a in inventario.achados.filter(encerrado_em__isnull=True)}
    novos = []
    for achado in achados:
        anterior = existentes.get(achado.chave)
        if anterior and all(getattr(anterior, campo) == getattr(achado, campo) for campo in CAMPOS_ACHADO):
            existentes.pop(achado.chave)
            continue
        achado.aberto_em = lote
        novos.append(achado)
    if existentes:
        inventario.achados.filter(pk__in=[a.pk for a in existentes.values()]).update(encerrado_em=lote)
    Achado.objects.bulk_create(novos)
