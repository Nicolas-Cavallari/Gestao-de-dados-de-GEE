import calendar
import re
import unicodedata
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from fractions import Fraction

from openpyxl.utils.datetime import from_excel


MESES = ("jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez")
NOMES_MESES = (
    "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
    "agosto", "setembro", "outubro", "novembro", "dezembro",
)
DIMENSOES = (
    {"J": "1", "kJ": "1000", "MJ": "1e6", "GJ": "1e9", "TJ": "1e12",
     "Wh": "3600", "kWh": "3.6e6", "MWh": "3.6e9", "GWh": "3.6e12"},
    {"mL": "0.001", "L": "1", "m³": "1000"},
    {"mg": "0.000001", "g": "0.001", "kg": "1", "t": "1000"},
    {"m": "0.001", "km": "1"},
)
MEDIDAS = {unidade: Decimal(fator) for grupo in DIMENSOES for unidade, fator in grupo.items()}
ALIASES_MEDIDA = {
    "m3": "m³", "m^3": "m³", "metro cubico": "m³", "metros cubicos": "m³",
    "litro": "L", "litros": "L", "lt": "L", "quilo": "kg", "quilos": "kg",
    "quilograma": "kg", "quilogramas": "kg", "tonelada": "t", "toneladas": "t",
    "unid": "un", "unidade": "un", "unidades": "un",
}
PADROES_MEDIDA = {"kwh": "kWh", "l": "L", "kg": "kg", "un": "un"}


def texto(valor):
    return str(valor).strip() if valor is not None else ""


def chave(valor):
    plano = unicodedata.normalize("NFKD", texto(valor).casefold())
    return " ".join("".join(char for char in plano if not unicodedata.combining(char)).split())


def cabecalho(valor):
    return " ".join(re.sub(r"[^a-z0-9]+", " ", chave(valor)).split())


def representar(numero):
    return format(numero.normalize(), "f") if numero else "0"


def decimal_valido(numero):
    return (
        numero.is_finite() and abs(numero) < Decimal("1e15")
        and len(numero.normalize().as_tuple().digits) <= 15
        and numero.normalize().as_tuple().exponent >= -12
    )


def quantidade(valor):
    if isinstance(valor, bool) or valor is None:
        return None
    if isinstance(valor, (int, float, Decimal)):
        candidato = texto(valor)
    else:
        candidato = texto(valor).replace("−", "-")
        if re.fullmatch(r"[+-]?\d{1,3}(?:\.\d{3})+,\d+", candidato):
            candidato = candidato.replace(".", "").replace(",", ".")
        elif re.fullmatch(r"[+-]?\d+,\d+", candidato):
            candidato = candidato.replace(",", ".")
        elif not (
            re.fullmatch(r"[+-]?\d+", candidato)
            or re.fullmatch(r"[+-]?\d+\.\d{1,12}", candidato)
            and not re.fullmatch(r"[+-]?\d{1,3}\.\d{3}", candidato)
        ):
            return None
    try:
        numero = Decimal(candidato)
        return numero if decimal_valido(numero) else None
    except InvalidOperation:
        return None


def unidade(valor):
    original = texto(valor)
    if original in MEDIDAS:
        return original
    return ALIASES_MEDIDA.get(chave(original), PADROES_MEDIDA.get(original.lower(), original))


def conversao(origem, destino):
    if not origem or not destino:
        return None
    if origem == destino:
        return Decimal(1)
    for grupo in DIMENSOES:
        if origem in grupo and destino in grupo:
            razao = Fraction(MEDIDAS[origem]) / Fraction(MEDIDAS[destino])
            divisor = razao.denominator
            for primo in (2, 5):
                while divisor % primo == 0:
                    divisor //= primo
            if divisor == 1:
                return Decimal(razao.numerator) / Decimal(razao.denominator)
            # Uma razão não terminante requer uma política de arredondamento.
            return None
    return None


def data(valor, epoca=None):
    if isinstance(valor, datetime):
        return valor.date()
    if isinstance(valor, date):
        return valor
    if isinstance(valor, (int, float)) and not isinstance(valor, bool) and epoca:
        try:
            return data(from_excel(valor, epoch=epoca))
        except (OverflowError, ValueError):
            return None
    valor = texto(valor)
    for formato in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(valor, formato).date()
        except ValueError:
            continue
    return None


def mes(valor, epoca=None):
    dia = data(valor, epoca)
    if dia:
        return dia.replace(day=1)
    valor = chave(valor)
    if numero := re.fullmatch(r"(\d{4})-(\d{1,2})", valor):
        ano, indice = map(int, numero.groups())
    elif parte := re.fullmatch(r"([a-z]+|\d{1,2})[ /.-]+(\d{4})", valor):
        nome, ano = parte.groups()
        nomes = {chave(nome): i for i, nome in enumerate(NOMES_MESES, start=1)}
        nomes.update({nome: i for i, nome in enumerate(MESES, start=1)})
        indice = int(nome) if nome.isdecimal() else nomes.get(nome, 0)
        ano = int(ano)
    else:
        return None
    try:
        return date(ano, indice, 1)
    except ValueError:
        return None


def somar_meses(periodo, meses):
    ano, indice = divmod(periodo.year * 12 + periodo.month - 1 + meses, 12)
    return date(ano, indice + 1, 1)


def meses_entre(inicio, fim, intervalo=1):
    total = (fim.year - inicio.year) * 12 + fim.month - inicio.month
    return [somar_meses(inicio, i) for i in range(0, total + 1, intervalo)]


def fim_do_mes(periodo):
    return periodo.replace(day=calendar.monthrange(periodo.year, periodo.month)[1])


def rotulo_mes(periodo):
    return f"{MESES[periodo.month - 1]}/{periodo.year}" if periodo else "—"
