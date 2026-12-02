from .exportacao import modelo_configuracao
from .planilhas import Arquivo


def vale_sul():
    locais = {
        "Taquara": "Taquara (matriz)",
        "Parobé": "Parobe",
        "Igrejinha": "",
    }
    fontes = [
        {
            "fonte": "Energia elétrica", "medida": "kWh", "escopo": "2", "desvio": "25%",
            "permite_zero": "Não", "evidencia": "Fatura da distribuidora", "aliases_fonte": "Energia|Eletricidade",
            "justificativa_escopo": "Eletricidade adquirida e consumida nas unidades. Confirmar limite.",
        },
        {
            "fonte": "Diesel (frota própria)", "medida": "L", "escopo": "1", "desvio": "25%",
            "evidencia": "Relatório de abastecimento ou nota e controle de consumo", "aliases_fonte": "Diesel",
            "justificativa_escopo": "Combustão móvel em frota própria ou controlada. Confirmar limite.",
        },
        {
            "fonte": "GLP (caldeira)", "medida": "kg", "escopo": "1", "desvio": "40%",
            "evidencia": "Nota e controle de consumo/estoque", "aliases_fonte": "GLP",
            "justificativa_escopo": "Combustão estacionária em caldeira controlada. Confirmar limite.",
        },
        {
            "fonte": "Gás refrigerante R-410A (recarga)", "medida": "kg", "escopo": "1",
            "evidencia": "Ordem de serviço", "recarga": "Sim", "gas": "R-410A",
            "justificativa_escopo": "Manutenção de equipamentos sob controle. Recarga é dado de atividade.",
        },
    ]
    regras = [
        {"unidade": local, "aliases_unidade": alias, **fonte}
        for local, alias in locais.items() for fonte in fontes
    ]
    papeis = [
        ("Taquara", "Marta", "Financeiro", "2026-01", "2026-10"),
        ("Parobé", "Carla", "Qualidade", "2026-01", "2026-10"),
        ("Igrejinha", "Jorge", "Manutenção", "2026-01", "2026-09"),
        ("Igrejinha", "Ana", "Manutenção", "2026-10", "2026-10"),
    ]
    dados = {
        "inventario": [{
            "nome": "Inventário 2026", "inicio": "2026-01", "fim": "2026-10",
            "abordagem": "Controle operacional (premissa a confirmar)", "prazo": 10,
        }],
        "regras": regras,
        "responsabilidades": [{
            "unidade": local, "pessoa": pessoa, "departamento": departamento, "papel": "Envia",
            "aliases": f"{pessoa} ({departamento})", "inicio": inicio, "fim": fim,
        } for local, pessoa, departamento, inicio, fim in papeis],
        "eventos": [{"inicio": "2026-01-01", "fim": "2026-01-19", "descricao": "Férias coletivas até 19/01"}],
    }
    return Arquivo.recebido("Matriz Vale Sul (demonstração).xlsx", modelo_configuracao(dados).getvalue())
