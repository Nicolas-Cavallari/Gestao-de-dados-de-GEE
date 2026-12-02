import math
import posixpath
import re
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from hashlib import sha256
from io import BytesIO
from pathlib import PurePosixPath
from zipfile import BadZipFile, ZipFile

from defusedxml import ElementTree
from defusedxml.common import DefusedXmlException
from openpyxl import load_workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.utils.cell import column_index_from_string
from openpyxl.worksheet.formula import ArrayFormula, DataTableFormula

from .middleware import LIMITE_ARQUIVO
from .normalizacao import cabecalho


MAX_LINHAS = 5_000
MAX_COLUNAS = 48
MAX_ABAS = 16
MAX_CELULAS = 160_000
MAX_EXPANDIDO = 24 * 1024 * 1024
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
TIPO_LIVRO = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"
NS_PLANILHA = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


class ErroPlanilha(ValueError):
    pass


@dataclass(frozen=True)
class Arquivo:
    nome: str
    conteudo: bytes

    @classmethod
    def recebido(cls, nome, conteudo):
        nome = PurePosixPath(str(nome).replace("\\", "/")).name
        nome = "".join(c for c in nome if c.isprintable())
        extensao = PurePosixPath(nome).suffix.lower()
        if extensao not in {".xlsx", ".csv"}:
            raise ErroPlanilha("Envie uma planilha .xlsx ou um arquivo .csv.")
        if not conteudo or len(conteudo) > LIMITE_ARQUIVO:
            raise ErroPlanilha("A planilha precisa ter conteúdo e pode ter até 4 MiB.")
        return cls(nome[:-len(extensao)][:180 - len(extensao)] + extensao, conteudo)

    @property
    def hash(self):
        return sha256(self.conteudo).hexdigest()


@dataclass(frozen=True)
class Linha:
    aba: str
    numero: int
    campos: dict
    original: list
    invalidos: dict
    coluna: int = 0
    leitura: dict | None = None


CAMPOS_COLETA = {
    "id": ("ID", "ID original"),
    "unidade": ("Unidade", "Unidade operacional", "Fábrica", "Local"),
    "periodo": ("Mês", "Mês de referência", "Período", "Referência", "Competência"),
    "fonte": ("Fonte", "Fonte de emissão", "Atividade"),
    "quantidade": ("Quantidade", "Valor", "Consumo"),
    "medida": ("Unidade de medida", "Unidade informada", "Unid. medida", "UM"),
    "remetente": ("Enviado por", "Remetente", "Responsável", "Informado por"),
    "canal": ("Canal", "Canal de envio"),
    "recebido": ("Recebido em", "Data de recebimento", "Data do envio"),
    "observacao": ("Observação do cliente", "Observação", "Observações"),
    "departamento": ("Departamento", "Área", "Setor"),
    "ativo": ("Ativo", "Equipamento", "Medidor"),
    "tipo_valor": ("Tipo do valor", "Tipo de valor"),
    "evidencia": ("Evidência", "Comprovante", "Referência da evidência"),
    "tipo_evidencia": ("Tipo de evidência",),
    "evidencia_periodo": ("Mês da evidência", "Período da evidência"),
    "evidencia_unidade": ("Unidade da evidência",),
    "ordem_servico": ("Ordem de serviço", "OS"),
    "equipamento_servico": ("Equipamento da ordem de serviço",),
    "gas": ("Tipo de gás", "Gás refrigerante", "Refrigerante"),
    "recuperado": ("kg recuperados", "Massa recuperada (kg)"),
    "metodo_estimativa": ("Método da estimativa",),
    "justificativa": ("Justificativa",),
}
CAMPOS_REVISAO = {
    "id": ("Registro",),
    "acao": ("Ação",),
    "motivo": ("Justificativa",),
    "evidencia": CAMPOS_COLETA["evidencia"],
    "tipo_evidencia": CAMPOS_COLETA["tipo_evidencia"],
    "evidencia_periodo": CAMPOS_COLETA["evidencia_periodo"],
    "evidencia_unidade": CAMPOS_COLETA["evidencia_unidade"],
    "ordem_servico": CAMPOS_COLETA["ordem_servico"],
    "equipamento_servico": CAMPOS_COLETA["equipamento_servico"],
    "gas": CAMPOS_COLETA["gas"],
    "recuperado": CAMPOS_COLETA["recuperado"],
    "tipo_valor": CAMPOS_COLETA["tipo_valor"],
    "metodo_estimativa": CAMPOS_COLETA["metodo_estimativa"],
}


def conferir_arquivo(arquivo):
    with ZipFile(BytesIO(arquivo.conteudo)) as zip_file:
        membros = zip_file.infolist()
        nomes = [m.filename for m in membros]
        if (
            len(membros) > 256 or len(set(nomes)) != len(nomes)
            or sum(m.file_size for m in membros) > MAX_EXPANDIDO
            or any(m.flag_bits & 1 for m in membros)
        ):
            raise ErroPlanilha("O arquivo excede os limites de leitura ou contém partes protegidas.")
        tipos = ElementTree.fromstring(zip_file.read("[Content_Types].xml"), forbid_dtd=True)
        if not any(item.get("ContentType") == TIPO_LIVRO and item.get("PartName") == "/xl/workbook.xml" for item in tipos):
            raise ErroPlanilha("Use uma pasta de trabalho .xlsx comum, sem macros.")

        total_celulas = 0
        for nome in nomes:
            partes = PurePosixPath(nome).parts
            if nome.startswith("/") or "\\" in nome or ".." in partes:
                raise ErroPlanilha("A estrutura interna da planilha é inválida.")
            if nome.lower().endswith(".bin") or nome.startswith(("xl/externalLinks/", "xl/embeddings/")):
                raise ErroPlanilha("Remova macros, vínculos externos e objetos incorporados antes de enviar.")
            if nome.endswith(".rels"):
                relacoes = ElementTree.fromstring(zip_file.read(nome), forbid_dtd=True)
                if any(item.get("TargetMode", "").lower() == "external" for item in relacoes):
                    raise ErroPlanilha("Remova os vínculos externos da planilha antes de enviar.")
                if nome == "xl/_rels/workbook.xml.rels":
                    for relacao in relacoes:
                        if relacao.get("Type", "").endswith("/worksheet"):
                            alvo = posixpath.normpath(posixpath.join("/xl", relacao.get("Target", ""))).lstrip("/")
                            if alvo not in nomes or not alvo.startswith("xl/worksheets/") or not alvo.endswith(".xml"):
                                raise ErroPlanilha("As abas da pasta de trabalho têm referências internas inválidas.")
            if nome.startswith("xl/worksheets/") and nome.endswith(".xml"):
                with zip_file.open(nome) as xml:
                    total_celulas += conferir_dimensoes(xml)
                if total_celulas > MAX_CELULAS:
                    raise ErroPlanilha("A quantidade total de células excede o limite de leitura.")
            elif nome.endswith(".xml") and nome != "[Content_Types].xml":
                ElementTree.fromstring(zip_file.read(nome), forbid_dtd=True)


def conferir_dimensoes(xml):
    linhas = colunas = celulas = 0
    for _, elemento in ElementTree.iterparse(xml, events=("end",), forbid_dtd=True):
        if elemento.tag == NS_PLANILHA + "row":
            linhas += 1
            colunas = 0
            if linhas > MAX_LINHAS + 20 or int(elemento.get("r", linhas)) > MAX_LINHAS + 20:
                raise ErroPlanilha(f"Cada aba pode conter até {MAX_LINHAS} linhas de dados.")
        if elemento.tag == NS_PLANILHA + "c":
            colunas += 1
            celulas += 1
            referencia = elemento.get("r")
            if referencia:
                partes = re.fullmatch(r"([A-Z]{1,3})([1-9]\d{0,6})", referencia)
                if not partes or int(partes[2]) > MAX_LINHAS + 20:
                    raise ErroPlanilha("A planilha contém coordenadas de célula inválidas ou fora do limite.")
                colunas = max(colunas, column_index_from_string(partes[1]))
            if colunas > MAX_COLUNAS or celulas > MAX_CELULAS:
                raise ErroPlanilha(f"Cada aba pode conter até {MAX_COLUNAS} colunas e {MAX_CELULAS} células.")
        elemento.clear()
    return celulas


def valor_original(valor):
    if isinstance(valor, (datetime, date, time)):
        return valor.isoformat(sep=" ") if isinstance(valor, datetime) else valor.isoformat()
    if isinstance(valor, timedelta):
        return str(valor)
    if isinstance(valor, float) and not math.isfinite(valor):
        return str(valor)
    if isinstance(valor, ArrayFormula):
        return valor.text or f"Fórmula de matriz ({valor.ref})"
    if isinstance(valor, DataTableFormula):
        return f"Fórmula de tabela ({valor.ref})"
    return valor


def ler_abas(arquivo, leitor):
    livro = None
    try:
        conferir_arquivo(arquivo)
        livro = load_workbook(BytesIO(arquivo.conteudo), read_only=True, keep_links=False, data_only=False)
        if len(livro.sheetnames) > MAX_ABAS:
            raise ErroPlanilha(f"O arquivo pode conter até {MAX_ABAS} abas.")
        if len({cabecalho(nome) for nome in livro.sheetnames}) != len(livro.sheetnames) or any(
            len(nome) > 31 for nome in livro.sheetnames
        ):
            raise ErroPlanilha("Use nomes distintos de até 31 caracteres para as abas da planilha.")
        return leitor(livro)
    except ErroPlanilha:
        raise
    except (BadZipFile, KeyError, ValueError, TypeError, IndexError, OverflowError, RuntimeError, OSError, SyntaxError,
            DefusedXmlException) as erro:
        raise ErroPlanilha("O arquivo não pôde ser lido como .xlsx. Salve uma nova cópia e tente novamente.") from erro
    finally:
        if livro is not None:
            livro.close()


def mapear_linhas(aba, campos, obrigatorios, buscar=False):
    aliases = {cabecalho(nome): campo for campo, nomes in campos.items() for nome in nomes}
    aba.reset_dimensions()
    linhas = enumerate(aba.iter_rows(max_col=MAX_COLUNAS), start=1)
    encontrado = False
    for numero, celulas in linhas:
        if numero > 20:
            break
        mapa = {i: aliases.get(cabecalho(celula.value)) for i, celula in enumerate(celulas)}
        mapeados = [campo for campo in mapa.values() if campo]
        if set(obrigatorios).issubset(mapeados):
            encontrado = True
            break
    if not encontrado:
        if buscar:
            return None
        nomes = ", ".join(campos[campo][0] for campo in obrigatorios)
        raise ErroPlanilha(f'A aba "{aba.title}" precisa conter as colunas {nomes}.')
    if len(mapeados) != len(set(mapeados)):
        raise ErroPlanilha(f'A aba "{aba.title}" contém colunas reconhecidas repetidas no cabeçalho.')

    headers = [celula.value if celula.value is not None else f"Coluna {i + 1}" for i, celula in enumerate(celulas)]
    resultado = []
    for numero, celulas in linhas:
        preenchidas = [(i, celula) for i, celula in enumerate(celulas) if celula.value is not None]
        if not preenchidas:
            continue
        valores = {mapa[i]: celula.value for i, celula in preenchidas if mapa.get(i)}
        invalidos = {mapa[i]: celula.data_type for i, celula in preenchidas
                     if mapa.get(i) and celula.data_type in ("f", "e")}
        originais = [[str(headers[i]), valor_original(celula.value)] for i, celula in preenchidas]
        resultado.append(Linha(aba.title, numero, valores, originais, invalidos))
    if len(resultado) > MAX_LINHAS:
        raise ErroPlanilha(f'Limite de {MAX_LINHAS} registros excedido na aba "{aba.title}".')
    return resultado


def abre_aba(livro, nome, obrigatoria=True):
    for aba in livro.worksheets:
        if cabecalho(aba.title) == cabecalho(nome):
            return aba
    if obrigatoria:
        raise ErroPlanilha(f'Inclua a aba "{nome}" conforme o modelo disponível para download.')
    return None


def texto_excel(valor):
    return ILLEGAL_CHARACTERS_RE.sub("", str(valor))[:32767]
