import re
from collections import defaultdict
from decimal import Decimal
from hashlib import sha256
from statistics import median

from openpyxl.utils.cell import get_column_letter

from .comprovantes import CAMPOS_ATIVIDADE, MENSAGEM_ANEXAR, TRATAMENTO_COMPROVADO, comprovante_valido, desvios_conhecidos
from .configuracao import IndiceDeRegras
from .leitura import competencia
from .models import Achado, ItemEsperado
from .normalizacao import cabecalho, chave, conversao, data, decimal_valido, fim_do_mes, mes, quantidade
from .normalizacao import representar, rotulo_mes, somar_meses, texto, unidade


VERSAO = "1.2"
BLOQUEIO, REVISAO, INFO = Achado.Gravidade.values
SITUACAO = ItemEsperado.Situacao
MATRIZ = {
    "R01": "Dado faltante", "R02": "Duplicidade", "R03": "Quantidade inválida", "R04": "Unidade incompatível",
    "R05": "Grafia padronizada", "R06": "Conversão de unidade", "R07": "Desvio da série", "R08": "Recarga de refrigerante",
    "R09": "Evidência ou estimativa", "R10": "Remetente a confirmar", "R11": "Envio após o prazo",
    "R12": "Período inválido", "R13": "Cadastro não reconhecido", "R14": "Aplicabilidade", "R15": "Valor negativo",
    "R16": "Zero a confirmar", "R17": "Fórmula ou erro de célula", "R18": "ID original repetido",
    "R19": "Evidência incompatível", "R20": "Data de recebimento inválida", "R21": "Departamento divergente",
    "R22": "Tipo de valor inconsistente",
    "R23": "Estrutura a conferir", "R24": "Linha auxiliar",
}
METADADOS_REVISAO = (
    "evidencia", "tipo_evidencia", "evidencia_periodo", "evidencia_unidade", "ordem_servico", "equipamento_servico",
    "gas", "recuperado", "tipo_valor", "metodo_estimativa",
)
TIPOS_VALOR = {
    "": "", "informado": "", "medido": "medido", "documentado": "medido",
    "estimado": "estimado", "estimativa": "estimado",
    "zero": "zero", "zero confirmado": "zero", "sem atividade": "zero", "sem recarga": "zero",
    "nao se aplica": "nao_aplicavel", "nao aplicavel": "nao_aplicavel",
}
ESTIMATIVA = re.compile(r"\b(estimad[oa]s?|lembrava|de memoria|aproximad[oa]s?|estimativa)\b")
TIPOS_EVIDENCIA = {"", "primaria", "documental", "registro manual"}


def contexto_registro(registro):
    return {"id": str(registro.id), "id_original": registro.id_original, "aba": registro.aba, "linha": registro.linha,
            "coluna": get_column_letter(registro.coluna) if registro.coluna else ""}


def vigentes(responsabilidades, item, papel=None):
    regra = item.regra
    return [
        atribuicao for atribuicao in responsabilidades
        if (not papel or atribuicao.papel == papel)
        and atribuicao.inicio <= item.periodo <= atribuicao.fim
        and (not atribuicao.unidade or atribuicao.unidade == regra.unidade)
        and (not atribuicao.fonte or atribuicao.fonte == regra.fonte)
        and (not atribuicao.ativo or atribuicao.ativo == regra.ativo)
    ]


def prazo_do_item(periodo, dia):
    return somar_meses(periodo, 1).replace(day=dia)


def confirmado(registro, codigo):
    return registro.confirmado or codigo in registro.revisao.get("confirmacoes", [])


class Validador:
    def __init__(self, inventario, itens, registros, responsabilidades, eventos, hoje):
        self.inventario = inventario
        self.itens = itens
        self.registros = registros
        self.responsabilidades = responsabilidades
        self.hoje = hoje
        self.desvios = desvios_conhecidos(inventario)
        regras = {item.regra_id: item.regra for item in itens}.values()
        self.indice = IndiceDeRegras([{
            campo: getattr(regra, campo) for campo in
            ("unidade", "fonte", "ativo", "aliases_unidade", "aliases_fonte", "aliases_ativo")
        } for regra in regras])
        self.matriz = {(item.regra.unidade, item.regra.fonte, item.regra.ativo, item.periodo): item for item in itens}
        self.calendario = defaultdict(list)
        for evento in eventos:
            self.calendario[evento.unidade].append(evento)
        self.agrupados = defaultdict(list)
        self.achados = {}
        self.itens_em_revisao = set()
        self.registros_em_revisao = set()
        self.evidencias_incoerentes = set()

    def evento(self, item):
        return next((
            evento for evento in (*self.calendario[""], *self.calendario[item.regra.unidade])
            if evento.inicio <= fim_do_mes(item.periodo) and evento.fim >= item.periodo
        ), None)

    def anotar(self, codigo, gravidade, descricao, acao="", *, item=None, registro=None, referencias=(),
               tratamento="", local="", periodo=None, variante=""):
        item = item or (registro.item if registro and registro.item_id else None)
        dados = registro.campos["dados"] if registro else {}
        local = item.regra.unidade if item else local or texto(dados.get("unidade"))
        fonte = item.regra.fonte if item else texto(dados.get("fonte"))
        periodo = item.periodo if item else periodo or (registro.periodo if registro else None)
        identidade = str(registro.id if registro else item.id if item else f"{local}|{periodo}")
        chave_achado = sha256(f"{codigo}|{identidade}|{variante}".encode()).hexdigest()
        self.achados[chave_achado] = Achado(
            inventario=self.inventario, item=item, registro=registro, chave=chave_achado, codigo=codigo,
            gravidade=gravidade, titulo=MATRIZ[codigo], descricao=descricao, acao=acao, tratamento=tratamento,
            unidade=local[:180], fonte=fonte[:180], periodo=periodo,
            referencias=[contexto_registro(r) for r in list(referencias or ([registro] if registro else []))[:30]],
        )
        if gravidade != INFO:
            if item and item.aplicavel:
                self.itens_em_revisao.add(item.id)
            if registro:
                self.registros_em_revisao.add(registro.id)

    def localizar_item(self, registro, campos):
        registro.item = None
        local = self.indice.local(campos.get("unidade"))
        fonte = self.indice.fonte(campos.get("fonte"))
        ativo = self.indice.ativo(local, fonte, campos.get("ativo"))
        periodo = registro.periodo
        if not periodo or not self.inventario.inicio <= periodo <= self.inventario.fim or periodo > self.hoje:
            self.anotar("R12", BLOQUEIO, "O mês está ausente, inválido, no futuro ou fora do inventário.",
                        "Confira o mês de referência na fonte original.", registro=registro)
        if not local or not fonte:
            campo = "unidade e a fonte" if not local and not fonte else "unidade" if not local else "fonte"
            self.anotar("R13", BLOQUEIO, f"Confira a {campo}. O cadastro não encontrou correspondência.",
                        "Use o nome ou um alias cadastrado no inventário.", registro=registro)
            return
        if (local, fonte) not in self.indice.ativos:
            self.anotar("R14", BLOQUEIO, "A fonte não está prevista para esta unidade.",
                        "Confirme a unidade, a fonte ou o limite do inventário.", registro=registro)
            return
        if ativo is None:
            self.anotar("R13", BLOQUEIO, "O ativo ou medidor não foi identificado na matriz.",
                        "Confira a coluna Ativo e a granularidade exigida.", registro=registro)
            return
        if not periodo or not self.inventario.inicio <= periodo <= self.inventario.fim or periodo > self.hoje:
            return
        registro.item = self.matriz.get((local, fonte, ativo, periodo))
        if not registro.item:
            self.anotar("R14", BLOQUEIO, "A combinação não é esperada neste mês pela vigência ou frequência configurada.",
                        "Confira o período de referência e a regra de coleta.", registro=registro)
            return
        self.agrupados[registro.item_id].append(registro)

    def normalizar_quantidade(self, registro, campos):
        original = campos.get("quantidade")
        informada = campos.get("medida")
        numero = quantidade(original)
        registro.quantidade = registro.medida = registro.fator = ""
        if (conflito := campos.get("conflito_medida")) and "medida" not in registro.revisao:
            self.anotar("R04", BLOQUEIO, f'O lançamento informa duas unidades diferentes ({informada} e {conflito}).',
                        "Confira qual unidade corresponde à medição.", registro=registro)
            return None
        if numero is None:
            descricao = (
                "A quantidade está em branco." if not texto(original)
                else "A quantidade contém texto, formato ambíguo ou precisão fora do limite."
            )
            self.anotar("R03", BLOQUEIO, descricao, "Confirme e envie a quantidade numérica. Informe zero se for o valor real.",
                        registro=registro)
        elif numero < 0:
            self.anotar("R15", BLOQUEIO, "O valor informado é negativo.",
                        "Confirme o valor e a natureza do lançamento.", registro=registro)

        item = registro.item
        if not item:
            return numero
        regra = item.regra
        medida_lida = unidade(informada)
        fator = conversao(medida_lida, regra.medida)
        if fator is None:
            self.anotar("R04", BLOQUEIO, f'A unidade "{texto(informada)[:80] or "em branco"}" não é compatível com {regra.medida}.',
                        "Verifique a unidade. A conversão precisa ser exata e tecnicamente compatível.", registro=registro)
            return numero
        if medida_lida != str(informada):
            self.anotar("R05", INFO, f'Grafia "{str(informada)[:80]}" padronizada para "{medida_lida}".',
                        registro=registro, tratamento="Padronizado automaticamente")
        if numero is None or numero < 0:
            return numero
        normalizado = numero * fator
        if not decimal_valido(normalizado):
            self.anotar("R03", BLOQUEIO, "A conversão excede o limite numérico aceito.",
                        "Confirme a escala e a precisão do valor original.", registro=registro, variante="conversao")
            return numero

        registro.quantidade = representar(normalizado)
        registro.medida = regra.medida
        registro.fator = representar(fator)
        if fator != 1:
            espera = not (texto(campos.get("evidencia")) or regra.recarga and texto(campos.get("ordem_servico")))
            acao = f"Confirme o valor na origem e informe a referência de {regra.evidencia or 'um comprovante'}."
            self.anotar("R06", REVISAO if espera else INFO,
                        f"{representar(numero)} {medida_lida} × {registro.fator} = {registro.quantidade} {regra.medida}.",
                        acao if espera else "", registro=registro, tratamento="Convertido automaticamente")
        if normalizado == 0 and not regra.permite_zero and not confirmado(registro, "R16"):
            self.anotar("R16", REVISAO, "A fonte foi configurada para exigir revisão quando o valor é zero.",
                        "Confirme se realmente não houve consumo no período.", registro=registro)
        return numero

    def validar_metadados(self, registro, campos, numero):
        item = registro.item
        tipo = chave(campos.get("tipo_valor"))
        registro.tipo_valor = TIPOS_VALOR.get(tipo, "")
        if not tipo and ESTIMATIVA.search(chave(campos.get("observacao"))):
            registro.tipo_valor = "estimado"
        if tipo not in TIPOS_VALOR or registro.tipo_valor == "zero" and numero != 0:
            self.anotar("R22", BLOQUEIO, "O tipo de valor é desconhecido ou diverge da quantidade.",
                        "Use Medido, Estimado, Zero ou Não se aplica e confira o valor.", registro=registro)
        if not registro.tipo_valor:
            registro.tipo_valor = "zero" if numero == 0 else "informado"

        if not item:
            registro.qualidade = "E"
            return
        regra = item.regra
        if regra.departamento and texto(campos.get("departamento")) and chave(regra.departamento) != chave(campos["departamento"]):
            self.anotar("R21", REVISAO if not confirmado(registro, "R21") else INFO,
                        "O departamento informado é diferente daquele cadastrado na matriz.",
                        "Confira a origem do registro.", registro=registro)
        remetentes = vigentes(self.responsabilidades, item, "envia")
        if remetentes and not confirmado(registro, "R10") and not any(
            chave(registro.remetente) in {chave(nome) for nome in [r.pessoa, *r.aliases]} for r in remetentes
        ):
            nomes = ", ".join(dict.fromkeys(r.pessoa for r in remetentes))
            self.anotar("R10", REVISAO, "O remetente não coincide com a responsabilidade vigente.",
                        f"Confirme o envio com {nomes}.", registro=registro)
        evidencia = texto(campos.get("evidencia"))
        ordem = texto(campos.get("ordem_servico")) if regra.recarga else ""
        esperado = regra.evidencia
        recarga_positiva = regra.recarga and numero is not None and numero > 0
        estimado = registro.tipo_valor == "estimado"
        estimativa_justificada = estimado and texto(campos.get("metodo_estimativa")) and confirmado(registro, "R09")
        if estimado and not estimativa_justificada:
            self.anotar("R09", REVISAO, "O valor foi declarado ou descrito como estimativa.",
                        "Obtenha o comprovante ou descreva o método de estimativa para revisão.", registro=registro)
        if (esperado and not regra.recarga and not self.inventario.demonstracao and not evidencia
                and not estimativa_justificada
                and registro.fator in {"", "1"}):
            self.anotar("R09", REVISAO, f"O documento exigido é {esperado}. Falta a referência.",
                        "Informe a referência do documento após conferir sua origem.", registro=registro,
                        variante="evidencia")

        inconsistencias = []
        tipo_evidencia = chave(campos.get("tipo_evidencia"))
        if tipo_evidencia not in TIPOS_EVIDENCIA or tipo_evidencia and not (evidencia or ordem):
            inconsistencias.append("classificação da evidência")
        periodo_doc = campos.get("evidencia_periodo")
        local_doc = campos.get("evidencia_unidade")
        if texto(periodo_doc) and mes(periodo_doc) != item.periodo:
            inconsistencias.append("mês do comprovante")
        if texto(local_doc) and self.indice.local(local_doc) != regra.unidade:
            inconsistencias.append("unidade do comprovante")
        gas = texto(campos.get("gas"))
        if regra.gas and gas and cabecalho(gas).replace(" ", "") != cabecalho(regra.gas).replace(" ", ""):
            inconsistencias.append("tipo de refrigerante")
        if inconsistencias:
            self.evidencias_incoerentes.add(registro.id)
            self.anotar("R19", BLOQUEIO, "Há divergências em " + ", ".join(inconsistencias) + ".",
                        "Confira o documento e envie os dados compatíveis com a atividade.", registro=registro)
        if recarga_positiva:
            faltam = []
            for nome, valor in (
                ("ordem de serviço", ordem), ("equipamento", regra.ativo or texto(campos.get("equipamento_servico"))),
                ("tipo de gás", gas), ("massa recuperada (kg)", texto(campos.get("recuperado"))),
            ):
                if not valor:
                    faltam.append(nome)
            recuperado = quantidade(campos.get("recuperado"))
            if texto(campos.get("recuperado")) and (recuperado is None or recuperado < 0):
                faltam.append("massa recuperada válida")
            if faltam:
                self.anotar("R08", REVISAO, f"Recarga positiva. A informação precisa de {', '.join(faltam)}.",
                            "Confira a ordem de serviço com a manutenção e informe os dados do equipamento.", registro=registro)
        if inconsistencias or registro.id in self.registros_em_revisao and (
            estimado or not registro.quantidade or not evidencia and not ordem and
            (recarga_positiva or esperado and not self.inventario.demonstracao)
        ):
            registro.qualidade = "E"
        elif estimado:
            registro.qualidade = "D"
        elif (evidencia or ordem) and tipo_evidencia != "registro manual":
            registro.qualidade = "A" if tipo_evidencia == "primaria" else "B"
        else:
            registro.qualidade = "C"

    def validar_registro(self, registro):
        campos = registro.campos["dados"] | registro.revisao
        leitura = registro.campos.get("leitura", {})
        remapeado = all(c in registro.revisao for c in CAMPOS_ATIVIDADE if c != "ativo")
        if leitura.get("auxiliar") or leitura.get("incerta") and not remapeado:
            registro.item = None
            registro.quantidade = registro.medida = registro.fator = ""
            if leitura.get("auxiliar"):
                self.anotar("R24", INFO, leitura["auxiliar"], registro=registro, tratamento="Origem preservada")
            else:
                registro.qualidade = "E"
                self.anotar("R23", BLOQUEIO, leitura["incerta"],
                            "Identifique a unidade, a atividade, o período e o valor na revisão do portal.", registro=registro)
            return
        if "periodo" in registro.revisao:
            registro.periodo = competencia(campos["periodo"])
        if "recebido" in registro.revisao:
            registro.recebido_em = data(campos["recebido"])
        for campo, limite in (("remetente", 180), ("departamento", 120), ("canal", 80)):
            if campo in registro.revisao:
                setattr(registro, campo, texto(campos[campo])[:limite])
        self.localizar_item(registro, campos)
        invalidos = set(registro.campos["invalidos"]).difference(registro.revisao)
        if invalidos:
            self.anotar("R17", BLOQUEIO, "Há fórmulas ou erros do Excel nos campos " + ", ".join(sorted(invalidos)) + ".",
                        "Substitua os campos afetados pelos valores conferidos no portal.", registro=registro)
        item = registro.item
        declaracao_nao_aplicavel = TIPOS_VALOR.get(chave(campos.get("tipo_valor"))) == "nao_aplicavel"
        if item and not item.aplicavel and declaracao_nao_aplicavel and not texto(campos.get("quantidade")):
            registro.quantidade = registro.medida = registro.fator = ""
            registro.tipo_valor, registro.qualidade = "nao_aplicavel", "C"
            return
        if (item and not item.aplicavel) or declaracao_nao_aplicavel:
            self.anotar("R14", BLOQUEIO, "A declaração ou o valor informado diverge da aplicabilidade cadastrada.",
                        "Confira a justificativa de aplicabilidade na matriz de coleta.", registro=registro,
                        variante="declaracao")
        numero = self.normalizar_quantidade(registro, campos)
        self.validar_metadados(registro, campos, numero)

        if texto(campos.get("recebido")) and (
            not registro.recebido_em or registro.recebido_em > self.hoje
            or registro.periodo and registro.recebido_em < registro.periodo
        ):
            self.anotar("R20", REVISAO, "A data de envio é inválida, está no futuro ou antecede o mês de referência.",
                        "Confirme a data do envio no canal de origem.", registro=registro)

    def analisar_completude(self):
        atrasos = defaultdict(list)
        for item in self.itens:
            if not item.aplicavel:
                continue
            ativos = self.agrupados[item.id]
            prazo = prazo_do_item(item.periodo, self.inventario.prazo)
            if not ativos and not self.inventario.inferido and self.hoje > prazo:
                responsaveis = ", ".join(dict.fromkeys(r.pessoa for r in vigentes(self.responsabilidades, item, "envia")))
                pedido = "Solicite o valor ou uma justificativa" + (f" a {responsaveis}." if responsaveis else ".")
                self.anotar("R01", BLOQUEIO, f"Nenhum registro recebido até o prazo de {prazo:%d/%m/%Y}.",
                            pedido, item=item)
            elif len(ativos) > 1:
                valores = {(r.quantidade, r.medida) for r in ativos}
                repetido = len(valores) == 1 and all(r.quantidade for r in ativos)
                descricao = "Os valores padronizados coincidem." if repetido else "Há valores diferentes ou incompletos."
                self.anotar("R02", BLOQUEIO, f"{len(ativos)} registros para a mesma chave. {descricao}",
                            "Confirme qual registro deve permanecer ativo e arquive os demais.",
                            item=item, referencias=ativos)
            if self.inventario.inferido:
                continue
            datados = [r for r in ativos if r.recebido_em and item.periodo <= r.recebido_em <= self.hoje]
            if datados:
                primeiro = min(datados, key=lambda r: r.recebido_em)
                if primeiro.recebido_em > prazo:
                    atrasos[(item.regra.unidade, item.periodo)].append(primeiro)
        for (local, periodo), registros in atrasos.items():
            dias = max((r.recebido_em - fim_do_mes(periodo)).days for r in registros)
            self.anotar("R11", INFO, f"{len(registros)} item(ns) chegaram após o dia {self.inventario.prazo} do mês seguinte. "
                        f"A maior defasagem foi de {dias} dias após o mês de referência.",
                        "Alinhe o calendário de entrega com o responsável.", local=local, periodo=periodo, referencias=registros)

    def analisar_ids(self):
        grupos = defaultdict(list)
        for registro in self.registros:
            identificador = registro.revisao.get("id", registro.id_original)
            if identificador:
                grupos[(registro.lote_id, registro.aba, identificador)].append(registro)
        for (_, _, identificador), registros in grupos.items():
            linhas = {r.linha for r in registros}
            if len(linhas) > 1:
                self.anotar("R18", INFO, f'O identificador original "{identificador}" aparece em {len(linhas)} linhas da aba.',
                            "Compare as linhas na origem.", registro=registros[0], referencias=registros)

    def analisar_desvios(self):
        series = defaultdict(list)
        detectados = {}
        for item in self.itens:
            registros = self.agrupados[item.id]
            if (item.aplicavel and item.regra.desvio is not None and len(registros) == 1 and registros[0].quantidade):
                series[item.regra_id].append((item, registros[0]))
        for serie in series.values():
            base = {
                item.id: Decimal(r.quantidade) for item, r in serie
                if item.id not in self.itens_em_revisao and r.tipo_valor != "estimado" and not self.evento(item)
                and (not self.desvios.exige_comprovante(r) or comprovante_valido(r))
            }
            for item, registro in serie:
                comparaveis = [valor for outro, valor in base.items() if outro != item.id]
                if len(comparaveis) < 3:
                    self.anotar("R07", INFO, f"Há {len(comparaveis)} outros meses elegíveis. São necessários pelo menos três.",
                                registro=registro, tratamento="Histórico insuficiente")
                    continue
                referencia = median(comparaveis)
                valor = Decimal(registro.quantidade)
                if not referencia and not valor:
                    continue
                desvio = (valor - referencia) / referencia if referencia else None
                if desvio is not None and abs(desvio) <= item.regra.desvio:
                    continue
                evento = self.evento(item)
                comparacao = f"{desvio:+.0%} em relação à mediana" if desvio is not None else "Valor positivo com mediana zero"
                descricao = (f"{comparacao} de {representar(referencia)} {item.regra.medida} "
                             f"({len(comparaveis)} outros meses).")
                if evento:
                    self.anotar("R07", INFO, f"{descricao} Evento de calendário: {evento.descricao}.",
                                registro=registro, tratamento="Justificado pelo calendário")
                else:
                    detectados[registro.id] = descricao

        for registro in self.registros:
            if registro.item and not registro.item.aplicavel:
                continue
            if registro.id not in detectados and not self.desvios.exige_comprovante(registro):
                continue
            descricao = detectados.get(registro.id, "Uma versão deste lançamento ou item apresentou desvio de série.")
            comprovado = (comprovante_valido(registro) and registro.tipo_valor != "estimado"
                          and registro.id not in self.evidencias_incoerentes)
            self.anotar("R07", INFO if comprovado else REVISAO, descricao, "" if comprovado else MENSAGEM_ANEXAR,
                        registro=registro, tratamento=TRATAMENTO_COMPROVADO if comprovado else "")

    def executar(self):
        for registro in self.registros:
            self.validar_registro(registro)
        self.analisar_completude()
        self.analisar_ids()
        self.analisar_desvios()
        reabertos = []
        for item in self.itens:
            registros = self.agrupados[item.id]
            item.quantidade_registros = len(registros)
            if not item.aplicavel:
                item.situacao = SITUACAO.NAO_APLICAVEL
            elif not registros:
                item.situacao = SITUACAO.FALTANTE if item.id in self.itens_em_revisao else SITUACAO.AGUARDANDO
            elif item.id in self.itens_em_revisao:
                item.situacao = SITUACAO.PENDENTE
            elif registros[0].aprovado:
                item.situacao = SITUACAO.APROVADO
            else:
                item.situacao = SITUACAO.VERIFICADO
            if item.situacao != SITUACAO.APROVADO:
                for registro in registros:
                    if registro.aprovado:
                        reabertos.append(registro)
                    if item.situacao == SITUACAO.PENDENTE and len(registros) > 1:
                        registro.qualidade = "E"
        return list(self.achados.values()), reabertos
