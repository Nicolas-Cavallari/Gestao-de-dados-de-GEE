"""Extrai lançamentos a partir da estrutura recebida e registra de onde vieram."""

import csv
import re
from collections import Counter
from dataclasses import dataclass, field
from datetime import date
from difflib import get_close_matches
from io import StringIO

from openpyxl.utils.cell import get_column_letter

from .normalizacao import MEDIDAS, MESES, NOMES_MESES, cabecalho, chave, mes, quantidade, texto, unidade
from .planilhas import CAMPOS_COLETA, MAX_CELULAS, MAX_COLUNAS, MAX_LINHAS, ErroPlanilha, Linha, ler_abas, valor_original


VARIACOES = {
    "id": ("identificador", "id lançamento", "record id", "nº lançamento"),
    "unidade": ("filial", "estabelecimento", "planta", "instalação", "localidade", "site", "facility",
                "plant", "branch", "location", "sucursal", "unidade fabril", "centro operacional"),
    "periodo": ("data", "data de referência", "mês ano", "mês de consumo", "período de apuração",
                "competência mês", "reporting period", "month", "date", "mes de reporte", "fecha"),
    "fonte": ("insumo", "recurso", "tipo de consumo", "produto", "material", "combustível", "tipo de combustível",
              "indicador", "emission source", "source", "fuel", "activity", "fuente", "recurso consumido"),
    "quantidade": ("qtd", "qtde", "qtd consumida", "volume", "total", "valor informado", "valor consumido", "consumo mensal",
                   "quantidade consumida", "consumo total", "quantity", "amount", "usage", "consumption",
                   "cantidad", "consumo reportado"),
    "medida": ("unid", "u m", "und", "unid medida", "unidades", "medida", "uom", "unit", "unit of measure",
               "unidad de medida"),
    "departamento": ("centro de custo", "department"),
    "ativo": ("placa", "identificação do equipamento", "asset", "meter", "medidor id"),
    "remetente": ("responsável pelo lançamento", "solicitante", "reported by"),
    "observacao": ("obs", "comentário", "notas", "remarks", "comment"),
    "ano": ("ano", "ano base", "exercício", "year", "reporting year", "año"),
}
ALIASES = {cabecalho(nome): campo for campo, nomes in CAMPOS_COLETA.items() for nome in nomes}
ALIASES.update({cabecalho(nome): campo for campo, nomes in VARIACOES.items() for nome in nomes})
ALVOS = {"unidade", "fonte", "periodo", "quantidade", "medida"}
MESES_EXTERNOS = {
    "feb": 2, "apr": 4, "may": 5, "aug": 8, "sep": 9, "oct": 10, "dec": 12,
    "january": 1, "february": 2, "march": 3, "april": 4, "june": 6, "july": 7, "august": 8,
    "september": 9, "october": 10, "november": 11, "december": 12,
    "ene": 1, "abr": 4, "ago": 8, "dic": 12, "enero": 1, "febrero": 2, "abril": 4,
    "mayo": 5, "junio": 6, "julio": 7, "agosto": 8, "septiembre": 9, "octubre": 10, "diciembre": 12,
}
NUMEROS_MESES = MESES_EXTERNOS | {chave(v): i for i, v in enumerate(MESES, 1)} | {
    chave(v): i for i, v in enumerate(NOMES_MESES, 1)
}
PADRAO_METRICA = re.compile(r"\b(eletricidade|electricity|energia|diesel|glp|agua|gasolina|etanol|gas natural|"
                           r"refrigerante|residuos|lenha|biomassa|querosene|vapor)\b")
ABAS_AUXILIARES = {"leia me", "readme", "legenda", "instrucoes", "dicionario", "notas", "graficos"}
MAX_PROCURA = 100


@dataclass(frozen=True)
class CelulaCSV:
    value: str
    data_type: str = "s"


@dataclass
class Layout:
    cabecalho: int = 0
    nomes: tuple = ()
    mapa: dict = field(default_factory=dict)
    medidas: dict = field(default_factory=dict)
    series: dict = field(default_factory=dict)
    contexto: dict = field(default_factory=dict)
    sugeridas: set = field(default_factory=set)


def medida_conhecida(valor):
    return unidade(valor) in MEDIDAS or unidade(valor) == "un"


def ano_valido(valor):
    t = texto(valor)
    return int(t) if re.fullmatch(r"(19|20|21)\d{2}", t) else None


def competencia(valor, ano=None, epoca=None):
    t = chave(valor)
    if compacto := re.fullmatch(r"((?:19|20|21)\d{2})(0[1-9]|1[0-2])", t):
        return date(int(compacto[1]), int(compacto[2]), 1)
    if partes := re.fullmatch(r"((?:19|20|21)\d{2})[ ./-]+([a-z]+|\d{1,2})", t):
        t = f"{partes[2]}/{partes[1]}"
    if partes := re.fullmatch(r"([a-z]+)[ ./-]+((?:19|20|21)\d{2})", t):
        if indice := NUMEROS_MESES.get(partes[1]):
            return date(int(partes[2]), indice, 1)
    if ano:
        indice = NUMEROS_MESES.get(t)
        if t in {str(i) for i in range(1, 13)} | {f"{i:02}" for i in range(1, 13)}:
            indice = int(t)
        if indice:
            return date(ano, indice, 1)
    if ano_valido(valor) or isinstance(valor, (int, float)) and not 10_000 <= valor <= 100_000:
        return None
    return mes(t) or mes(valor, epoca)


def separar_medida(valor):
    t = texto(valor)
    if partes := re.fullmatch(r"(.+?)\s*[\[(]([^()\[\]]+)[\])]", t):
        if medida_conhecida(partes[2]):
            return partes[1].strip(), partes[2].strip()
    partes = t.rsplit(None, 1)
    if len(partes) == 2 and medida_conhecida(partes[1]):
        return partes[0].strip(" -_/"), partes[1]
    return t, ""


def campo_cabecalho(valor):
    nome = cabecalho(valor)
    if nome in ALIASES:
        return ALIASES[nome]
    if not 7 <= len(nome) <= 45 or nome.isdecimal():
        return None
    candidatos = get_close_matches(nome, ALIASES, n=3, cutoff=0.88)
    campos = {ALIASES[candidato] for candidato in candidatos}
    return campos.pop() if len(campos) == 1 else None


def extrair_contexto(titulo, linhas):
    contexto = {}
    if periodo := competencia(titulo):
        contexto["periodo"] = periodo
    elif ano := ano_valido(titulo):
        contexto["ano"] = ano
    if partes := re.fullmatch(r"(?:filial|unidade|site)\s*[:–-]\s*(.+)", titulo, re.I):
        contexto["unidade"] = partes[1].strip()
    fonte, medida = separar_medida(titulo)
    if PADRAO_METRICA.search(chave(fonte)):
        contexto["fonte"] = fonte
        if medida:
            contexto["medida"] = medida
    for _, celulas in linhas:
        valores = [texto(c.value) for c in celulas if texto(c.value)]
        if not valores or len(valores) > 2:
            continue
        pares = valores if len(valores) == 2 else re.split(r"\s*[:=]\s*", valores[0], maxsplit=1)
        if len(pares) == 1 and re.fullmatch(r"(ano(?:[ -]base)?|exerc[ií]cio)\s+\d{4}", pares[0], re.I):
            pares = pares[0].rsplit(None, 1)
        if len(pares) != 2:
            continue
        campo = ALIASES.get(cabecalho(pares[0]))
        valor = pares[1]
        if campo == "ano" and ano_valido(valor):
            contexto[campo] = ano_valido(valor)
        elif campo == "periodo" and competencia(valor, contexto.get("ano")):
            contexto[campo] = valor
        elif campo == "medida" and medida_conhecida(valor):
            contexto[campo] = valor
        elif campo in {"unidade", "fonte"} and cabecalho(valor) not in ALIASES and len(valor) <= 140:
            contexto[campo] = valor
    return contexto


def mes_em_coluna(valor, contexto, epoca):
    t = chave(valor)
    if t in NUMEROS_MESES:
        return t
    # Numeração de colunas e contadores não são datas de cabeçalho.
    if isinstance(valor, (int, float)) and not re.fullmatch(r"\d{6}", t):
        return None
    return competencia(valor, contexto.get("ano"), epoca)


def classificar_cabecalho(celulas, seguintes, contexto, epoca):
    candidatos, medidas, series = {}, {}, {}
    for posicao, celula in enumerate(celulas):
        valor = celula.value
        if not texto(valor):
            continue
        base, medida = separar_medida(valor)
        campo = campo_cabecalho(base)
        if campo == "unidade":
            amostra = [linha[posicao].value for _, linha in seguintes if posicao < len(linha) and texto(linha[posicao].value)]
            if amostra and sum(medida_conhecida(v) for v in amostra) / len(amostra) >= 0.8:
                campo = "medida"
        if campo:
            candidatos.setdefault(campo, []).append(posicao)
            if medida and campo == "quantidade":
                medidas[posicao] = medida
        elif periodo := mes_em_coluna(valor, contexto, epoca):
            series[posicao] = ("periodo", periodo, medida)
        elif medida or PADRAO_METRICA.search(chave(base)):
            if not re.search(r"\b(preco|custo|valor monetario|price|cost)\b", chave(base)):
                series[posicao] = ("fonte", base, medida)
    mapa = {campo: posicoes[0] for campo, posicoes in candidatos.items() if len(posicoes) == 1}
    meses = {p: valor for p, valor in series.items() if valor[0] == "periodo"}
    atividades = {p: valor for p, valor in series.items() if valor[0] == "fonte"}
    ancora = set(mapa) & ALVOS
    if {"periodo", "fonte", "quantidade"}.issubset(mapa):
        return 2 * len(ancora) + 1, mapa, medidas, {}
    if len(meses) >= 2 and ancora & {"unidade", "fonte", "medida"}:
        return 4 + len(ancora), mapa, medidas, meses
    if atividades and ("periodo" in mapa or "periodo" in contexto):
        return 5 + len(ancora), mapa, medidas, atividades
    if ("quantidade" in candidatos and len(ancora - {"quantidade"}) >= 1
            or len(ancora & {"unidade", "periodo", "fonte"}) >= 2):
        return 2 * len(ancora) + int("quantidade" in mapa), mapa, medidas, {}
    return 0, {}, {}, {}


def inferir_posicoes(linhas, mapa, epoca, ano):
    candidatos = {"periodo": [], "medida": [], "quantidade": []}
    ocupadas = set(mapa.values())
    for coluna in range(max((len(celulas) for _, celulas in linhas), default=0)):
        if coluna in ocupadas:
            continue
        valores = [celulas[coluna].value for _, celulas in linhas if coluna < len(celulas) and texto(celulas[coluna].value)]
        if not valores:
            continue
        minimo = len(valores) * 0.8
        if sum(competencia(v, ano) is not None and not texto(v).isdigit() for v in valores) >= minimo:
            candidatos["periodo"].append(coluna)
        elif sum(medida_conhecida(v) for v in valores) >= minimo:
            candidatos["medida"].append(coluna)
        elif sum(quantidade(v) is not None for v in valores) >= minimo:
            candidatos["quantidade"].append(coluna)
    return {campo: possiveis[0] for campo, possiveis in candidatos.items() if len(possiveis) == 1 and campo not in mapa}


def descobrir_layout(titulo, linhas, epoca, orientacao):
    amostra = linhas[:MAX_PROCURA]
    escolhido = orientacao.get("cabecalho")
    layout = Layout()
    maior_pontuacao = 0
    contexto = extrair_contexto(titulo, amostra[:12])
    for indice, (numero, celulas) in enumerate(linhas if escolhido else amostra):
        if escolhido is not None and numero != escolhido:
            continue
        pontos, mapa, medidas, series = classificar_cabecalho(celulas, linhas[indice + 1:indice + 7], contexto, epoca)
        if pontos > maior_pontuacao or escolhido is not None:
            layout = Layout(numero, tuple(c.value for c in celulas), mapa, medidas, series)
            maior_pontuacao = pontos
    if escolhido and layout.cabecalho != escolhido:
        raise ErroPlanilha(f'A linha de cabeçalho indicada está vazia ou não existe na aba "{titulo}".')
    anteriores = [linha for linha in amostra if linha[0] < layout.cabecalho] if layout.cabecalho else []
    layout.contexto = extrair_contexto(titulo, anteriores) | orientacao.get("contexto", {})
    depois = [linha for linha in linhas if linha[0] > layout.cabecalho]
    if "quantidade" in orientacao.get("colunas", {}):
        layout.series = {}
    if not layout.series:
        sugeridas = inferir_posicoes(depois[:25], layout.mapa, epoca, layout.contexto.get("ano"))
        # Um cabeçalho reconhecido tem precedência sobre um palpite pelos valores seguintes.
        nomes = {i: campo_cabecalho(separar_medida(v)[0]) for i, v in enumerate(layout.nomes)}
        sugeridas = {c: i for c, i in sugeridas.items() if not nomes.get(i) and c not in nomes.values()}
        layout.mapa.update(sugeridas)
        layout.sugeridas = set(sugeridas).difference(orientacao.get("colunas", {}))
    layout.mapa.update(orientacao.get("colunas", {}))
    for campo, coluna in orientacao.get("colunas", {}).items():
        layout.mapa = {alvo: posicao for alvo, posicao in layout.mapa.items() if posicao != coluna or alvo == campo}
    for campo in orientacao.get("contexto", {}):
        if campo != "ano" and campo not in orientacao.get("colunas", {}):
            layout.mapa.pop(campo, None)
            layout.sugeridas.discard(campo)
    return layout


def extrair_linha(titulo, numero, celulas, layout, epoca):
    valores = {i: c.value for i, c in enumerate(celulas) if texto(c.value)}
    if not valores:
        return []
    original = [
        [texto(layout.nomes[i]) if i < len(layout.nomes) and texto(layout.nomes[i]) else get_column_letter(i + 1),
         valor_original(valor)]
        for i, valor in valores.items()
    ]
    primeiro = cabecalho(next(iter(valores.values())))
    repetido = bool(layout.mapa) and sum(
        i in valores and i < len(layout.nomes) and cabecalho(valores[i]) == cabecalho(layout.nomes[i])
        for i in layout.mapa.values()
    ) >= max(2, len(layout.mapa) - 1)
    if repetido or primeiro in {"total", "subtotal", "total geral", "grand total", "total general"}:
        motivo = "Cabeçalho repetido" if repetido else "Linha de totalização"
        return [Linha(titulo, numero, {}, original, {}, leitura={"auxiliar": motivo})]

    fontes_coluna = {campo: i for campo, i in layout.mapa.items() if campo != "ano"}
    campos = {campo: valores[i] for campo, i in fontes_coluna.items() if i in valores}
    ano = ano_valido(valores.get(layout.mapa.get("ano"))) or layout.contexto.get("ano")
    registros = []
    for coluna, serie in (layout.series.items() if layout.series else [(None, None)]):
        brutos = {k: v for k, v in layout.contexto.items() if k in ALVOS and k not in fontes_coluna} | campos
        origem = fontes_coluna.copy()
        if serie:
            eixo, valor, medida = serie
            brutos[eixo] = valor
            brutos["quantidade"] = valores.get(coluna)
            origem["quantidade"] = coluna
        else:
            medida = layout.medidas.get(origem.get("quantidade"))
        if medida:
            if not texto(brutos.get("medida")):
                brutos["medida"] = medida
            elif unidade(brutos["medida"]) != unidade(medida):
                brutos["conflito_medida"] = medida
        bruto = brutos.get("quantidade")
        medida_original = brutos.get("medida")
        if isinstance(bruto, str) and not bruto.startswith("="):
            numero_com_unidade, informada = separar_medida(bruto)
            if not informada:
                if partes := re.fullmatch(r"([+-]?[\d.,]+)\s*([a-zA-Z][a-zA-Z0-9³²^]*)", bruto.strip()):
                    if medida_conhecida(partes[2]):
                        numero_com_unidade, informada = partes.groups()
            if informada and quantidade(numero_com_unidade) is not None:
                brutos["quantidade"] = numero_com_unidade
                if texto(brutos.get("medida")) and unidade(brutos["medida"]) != unidade(informada):
                    brutos["conflito_medida"] = informada
                elif not texto(brutos.get("medida")):
                    brutos["medida"] = informada
        if periodo := competencia(brutos.get("periodo"), ano, epoca):
            brutos["periodo"] = periodo
        invalidos = {
            campo: celulas[i].data_type for campo, i in origem.items()
            if i in valores and celulas[i].data_type in {"f", "e"}
        }
        leitura = {"cabecalho": layout.cabecalho,
                   "colunas": {campo: get_column_letter(i + 1) for campo, i in origem.items()}}
        if bruto is not None:
            leitura["quantidade_original"] = valor_original(bruto)
        if medida_original is not None:
            leitura["medida_original"] = valor_original(medida_original)
        if "quantidade" not in origem:
            leitura["incerta"] = "A coluna de quantidade não pôde ser identificada."
        elif not any(k in brutos for k in ("unidade", "fonte", "periodo")):
            leitura["incerta"] = "Falta contexto para identificar unidade operacional, fonte ou período."
        elif layout.sugeridas:
            leitura["incerta"] = "Há colunas sugeridas pelo conteúdo. Confirme suas posições no ajuste de leitura."
            leitura["sugeridas"] = sorted(layout.sugeridas)
        registros.append(Linha(titulo, numero, brutos, original, invalidos,
                               coluna + 1 if coluna is not None else 0, leitura))
    return registros


def ler_tabela(titulo, linhas, epoca, orientacao):
    if cabecalho(titulo) in ABAS_AUXILIARES and not orientacao.get("aba"):
        return []
    layout = descobrir_layout(titulo, linhas, epoca, orientacao)
    linha_unidades = None
    if layout.cabecalho:
        seguinte = next(((n, c) for n, c in linhas if n > layout.cabecalho), None)
        if seguinte:
            valores = {i: texto(c.value) for i, c in enumerate(seguinte[1]) if texto(c.value)}
            colunas_dados = set(layout.series) | {layout.mapa.get("quantidade")}
            if valores and set(valores).issubset(colunas_dados) and all(medida_conhecida(v) for v in valores.values()):
                linha_unidades = seguinte[0]
                layout.medidas.update(valores)
                layout.series = {
                    i: (eixo, valor, medida or valores.get(i, ""))
                    for i, (eixo, valor, medida) in layout.series.items()
                }
    resultado = []
    for numero, celulas in linhas:
        if numero > layout.cabecalho and numero != linha_unidades:
            resultado.extend(extrair_linha(titulo, numero, celulas, layout, epoca))
        if len(resultado) > MAX_LINHAS:
            raise ErroPlanilha(f"O arquivo pode gerar até {MAX_LINHAS} registros após separar as colunas.")
    return resultado


def linhas_csv(arquivo):
    dados = arquivo.conteudo
    try:
        t = dados.decode("utf-16" if dados.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig")
    except UnicodeDecodeError:
        try:
            t = dados.decode("cp1252")
        except UnicodeDecodeError as erro:
            raise ErroPlanilha("Não foi possível ler a codificação do CSV.") from erro
    if "\0" in t:
        raise ErroPlanilha("O arquivo CSV deve conter texto separado em colunas.")
    amostra = "\n".join(t[:8192].splitlines()[:35])
    def pontuar(separador):
        try:
            larguras = Counter(len(l) for l in csv.reader(StringIO(amostra), delimiter=separador) if len(l) > 1)
        except csv.Error:
            return (0, 0)
        return max(((ocorrencias, largura) for largura, ocorrencias in larguras.items()), default=(0, 0))
    separador = max((";", ",", "\t"), key=pontuar)
    indice, total = 1, 0
    leitor = csv.reader(StringIO(t, newline=""), delimiter=separador, strict=True)
    try:
        for linha in leitor:
            total += len(linha)
            if len(linha) > MAX_COLUNAS or leitor.line_num > MAX_LINHAS + 20 or total > MAX_CELULAS:
                raise ErroPlanilha("O CSV excede o limite de linhas, colunas ou células.")
            if any(texto(v) for v in linha):
                yield indice, tuple(CelulaCSV(v) for v in linha)
            indice = leitor.line_num + 1
    except csv.Error as erro:
        raise ErroPlanilha("O CSV contém campos entre aspas que não puderam ser lidos.") from erro


def ler_coleta(arquivo, orientacao=None):
    orientacao = orientacao or {}
    selecionada = orientacao.get("aba", "")

    def ler(livro):
        nomes = {cabecalho(nome) for nome in livro.sheetnames}
        if not selecionada and {"dados organizados", "historico", "dados originais"}.issubset(nomes):
            raise ErroPlanilha("Este é um relatório organizado. Escolha uma aba de origem no ajuste de leitura.")
        resultado = []
        for aba in livro.worksheets:
            if selecionada and chave(aba.title) != chave(selecionada):
                continue
            aba.reset_dimensions()
            linhas = [
                (numero, celulas) for numero, celulas in enumerate(aba.iter_rows(max_col=MAX_COLUNAS), 1)
                if any(texto(c.value) for c in celulas)
            ]
            resultado.extend(ler_tabela(aba.title, linhas, livro.epoch, orientacao))
            if len(resultado) > MAX_LINHAS:
                raise ErroPlanilha(f"O arquivo pode gerar até {MAX_LINHAS} registros após separar as colunas.")
        return resultado, livro.epoch

    if arquivo.nome.lower().endswith(".csv"):
        titulo = "CSV"
        if selecionada and chave(selecionada) != "csv":
            raise ErroPlanilha('Para CSV, deixe a opção de aba em branco ou informe "CSV".')
        resultado, epoca = ler_tabela(titulo, list(linhas_csv(arquivo)), None, orientacao), None
    else:
        resultado, epoca = ler_abas(arquivo, ler)
    if not resultado:
        raise ErroPlanilha("Nenhum registro foi encontrado. Confira a aba, o conteúdo ou a linha inicial da tabela.")
    return resultado, epoca
