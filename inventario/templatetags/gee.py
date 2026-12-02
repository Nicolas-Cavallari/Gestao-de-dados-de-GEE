from decimal import Decimal, InvalidOperation

from django import template
from django.utils.formats import number_format

from inventario.normalizacao import NOMES_MESES, rotulo_mes


register = template.Library()


@register.filter
def competencia(valor):
    return rotulo_mes(valor)


@register.filter
def intervalo(inventario):
    inicio, fim = inventario.inicio, inventario.fim
    primeiro, ultimo = NOMES_MESES[inicio.month - 1], NOMES_MESES[fim.month - 1]
    if inicio == fim:
        return f"{primeiro.capitalize()} de {inicio.year}"
    if inicio.year == fim.year:
        return f"{primeiro.capitalize()} a {ultimo} de {fim.year}"
    return f"{primeiro.capitalize()} de {inicio.year} a {ultimo} de {fim.year}"


@register.filter
def numero(valor):
    if valor is None or valor == "":
        return "—"
    try:
        return number_format(Decimal(str(valor)), force_grouping=True, use_l10n=True)
    except InvalidOperation:
        return valor


@register.filter
def metadados(registro):
    return registro.campos["dados"] | registro.revisao
