from dataclasses import dataclass
from decimal import Decimal

from .normalizacao import chave, data, mes, meses_entre, quantidade, texto, unidade
from .planilhas import ErroPlanilha, abre_aba, ler_abas, mapear_linhas


CAMPOS_INVENTARIO = {
    "nome": ("Nome do inventário",),
    "inicio": ("Início",),
    "fim": ("Fim",),
    "abordagem": ("Abordagem de consolidação",),
    "prazo": ("Dia limite",),
}
CAMPOS_MATRIZ = {
    "unidade": ("Unidade",), "fonte": ("Fonte",), "medida": ("Unidade padrão",),
    "ativo": ("Ativo",), "departamento": ("Departamento",),
    "aliases_unidade": ("Outros nomes da unidade",), "aliases_fonte": ("Outros nomes da fonte",),
    "aliases_ativo": ("Outros nomes do ativo",),
    "escopo": ("Escopo preliminar",), "justificativa_escopo": ("Limite e classificação",),
    "inicio": ("Vigência inicial",), "fim": ("Vigência final",),
    "frequencia": ("Frequência",), "aplicavel": ("Aplicável",), "justificativa": ("Justificativa",),
    "permite_zero": ("Aceita zero",), "desvio": ("Limite de desvio",),
    "evidencia": ("Documento exigido",), "recarga": ("É recarga",), "gas": ("Tipo de gás",),
}
CAMPOS_RESPONSAVEIS = {
    "unidade": ("Unidade",), "fonte": ("Fonte",), "ativo": ("Ativo",),
    "pessoa": ("Pessoa",), "departamento": ("Departamento",), "aliases": ("Outros nomes",),
    "papel": ("Papel",), "inicio": ("Vigência inicial",), "fim": ("Vigência final",),
}
CAMPOS_EVENTOS = {
    "unidade": ("Unidade",), "inicio": ("Início",), "fim": ("Fim",), "descricao": ("Descrição",),
}
FREQUENCIAS = {"mensal": 1, "trimestral": 3, "anual": 12}
PAPEIS = {"envia", "esclarece", "revisa", "substituto"}


@dataclass(frozen=True)
class Configuracao:
    inventario: dict
    regras: list
    responsabilidades: list
    eventos: list


class Leitura:
    def __init__(self, linha, epoca):
        self.linha = linha
        self.epoca = epoca
        if linha.invalidos:
            self.falhar("Preencha com valores, sem fórmulas ou erros do Excel.")

    def falhar(self, mensagem):
        raise ErroPlanilha(f"{self.linha.aba}, linha {self.linha.numero}. {mensagem}")

    def campo(self, nome, limite, obrigatorio=False):
        valor = texto(self.linha.campos.get(nome))
        if (not valor and obrigatorio) or len(valor) > limite:
            self.falhar(f'Confira o preenchimento de "{nome.replace("_", " ")}" (até {limite} caracteres).')
        return valor

    def aliases(self, campo):
        return list(dict.fromkeys(
            nome.strip() for nome in self.campo(campo, 1200).split("|") if nome.strip()
        ))

    def periodo(self, nome, padrao=None):
        valor = self.linha.campos.get(nome)
        resultado = mes(valor, self.epoca) if texto(valor) else padrao
        if not resultado or not 1900 <= resultado.year <= 2199:
            self.falhar(f'Preencha "{nome}" com um mês válido, como 2026-01.')
        return resultado

    def booleano(self, campo, padrao):
        valor = chave(self.linha.campos.get(campo))
        if not valor:
            return padrao
        if valor in {"sim", "s", "1", "true"}:
            return True
        if valor in {"nao", "n", "0", "false"}:
            return False
        self.falhar(f'Informe Sim ou Não no campo "{campo}".')

    def limite_desvio(self):
        valor = self.linha.campos.get("desvio")
        if not texto(valor):
            return None
        if texto(valor).endswith("%"):
            numero = quantidade(texto(valor)[:-1])
            numero = numero / 100 if numero is not None else None
        else:
            numero = quantidade(valor)
        if numero is None or not Decimal("0.0001") <= numero <= 10 or numero != round(numero, 4):
            self.falhar("Informe um limite como 25% ou 0,25, com até quatro casas decimais na proporção.")
        return numero


def ler_configuracao(arquivo):
    def ler(livro):
        def linhas(nome, campos, exigidos, obrigatoria=True):
            aba = abre_aba(livro, nome, obrigatoria)
            return [Leitura(linha, livro.epoch) for linha in mapear_linhas(aba, campos, exigidos)] if aba else []

        metadados = linhas("Inventário", CAMPOS_INVENTARIO, tuple(CAMPOS_INVENTARIO))
        if len(metadados) != 1:
            raise ErroPlanilha("Preencha exatamente uma linha na aba Inventário.")
        leitura = metadados[0]
        inicio, fim = leitura.periodo("inicio"), leitura.periodo("fim")
        if not 1 <= len(meses_entre(inicio, fim)) <= 36:
            leitura.falhar("Escolha um intervalo de um a 36 meses.")
        prazo = quantidade(leitura.linha.campos.get("prazo"))
        if prazo is None or not 1 <= prazo <= 28 or prazo % 1:
            leitura.falhar("O dia limite do mês seguinte deve ser um inteiro entre 1 e 28.")
        inventario = {
            "nome": leitura.campo("nome", 120, True),
            "inicio": inicio, "fim": fim, "prazo": int(prazo),
            "abordagem": leitura.campo("abordagem", 240, True),
        }
        regras = [
            ler_regra(linha, inicio, fim)
            for linha in linhas("Matriz", CAMPOS_MATRIZ, ("unidade", "fonte", "medida"))
        ]
        if not regras or not any(regra["aplicavel"] for regra in regras):
            raise ErroPlanilha("Cadastre pelo menos uma fonte aplicável na aba Matriz.")
        if len(regras) > 400 or sum(len(meses_entre(r["inicio"], r["fim"], r["intervalo"])) for r in regras) > 5_000:
            raise ErroPlanilha("A matriz aceita até 400 combinações e 5.000 itens esperados por inventário.")
        indice = IndiceDeRegras(regras)
        responsabilidades = [
            ler_responsabilidade(linha, inicio, fim, indice) for linha in
            linhas("Responsáveis", CAMPOS_RESPONSAVEIS, ("pessoa", "papel"), False)
        ]
        eventos = [
            ler_evento(linha, inicio, fim, indice) for linha in
            linhas("Eventos", CAMPOS_EVENTOS, ("inicio", "fim", "descricao"), False)
        ]
        return Configuracao(inventario, regras, responsabilidades, eventos)

    return ler_abas(arquivo, ler)


def ler_vigencia(leitura, inicio, fim):
    primeira, ultima = leitura.periodo("inicio", inicio), leitura.periodo("fim", fim)
    if not inicio <= primeira <= ultima <= fim:
        leitura.falhar("A vigência deve estar dentro do inventário.")
    return primeira, ultima


def ler_regra(leitura, inicio, fim):
    primeira, ultima = ler_vigencia(leitura, inicio, fim)
    frequencia = chave(leitura.campo("frequencia", 20)) or "mensal"
    if frequencia not in FREQUENCIAS:
        leitura.falhar("Use Mensal, Trimestral ou Anual na frequência.")
    escopo = chave(leitura.campo("escopo", 20)).removeprefix("escopo ")
    if escopo not in {"", "1", "2", "3", "a confirmar"}:
        leitura.falhar("Use escopo 1, 2, 3 ou A confirmar.")
    aplicavel = leitura.booleano("aplicavel", True)
    recarga = leitura.booleano("recarga", False)
    medida = unidade(leitura.campo("medida", 30, True))
    gas = leitura.campo("gas", 40)
    if recarga and (medida != "kg" or not gas):
        leitura.falhar("Para recarga, use kg como unidade padrão e informe o tipo de gás.")
    return {
        "unidade": leitura.campo("unidade", 120, True), "fonte": leitura.campo("fonte", 140, True),
        "ativo": leitura.campo("ativo", 120), "departamento": leitura.campo("departamento", 120),
        "aliases_unidade": leitura.aliases("aliases_unidade"), "aliases_fonte": leitura.aliases("aliases_fonte"),
        "aliases_ativo": leitura.aliases("aliases_ativo"), "escopo": escopo,
        "justificativa_escopo": leitura.campo("justificativa_escopo", 300),
        "medida": medida, "inicio": primeira, "fim": ultima, "intervalo": FREQUENCIAS[frequencia],
        "aplicavel": aplicavel, "justificativa": leitura.campo("justificativa", 300, not aplicavel),
        "permite_zero": leitura.booleano("permite_zero", True), "desvio": leitura.limite_desvio(),
        "evidencia": leitura.campo("evidencia", 180), "recarga": recarga, "gas": gas,
    }


class IndiceDeRegras:
    def __init__(self, regras):
        self.unidades = {}
        self.fontes = {}
        self.ativos = {}
        for regra in regras:
            local, fonte, ativo = regra["unidade"], regra["fonte"], regra["ativo"]
            self.adicionar(self.unidades, local, regra["aliases_unidade"])
            self.adicionar(self.fontes, fonte, regra["aliases_fonte"])
            ativos = self.ativos.setdefault((local, fonte), {})
            if ativo in ativos.values():
                raise ErroPlanilha(f"A matriz repete a combinação {local} · {fonte} · {ativo or 'sem ativo'}.")
            if ativos and (not ativo or "" in ativos.values()):
                raise ErroPlanilha(f"Use uma única granularidade para {local} · {fonte}: total ou por ativo.")
            if not ativo and regra["aliases_ativo"]:
                raise ErroPlanilha("Defina o nome do ativo antes de cadastrar seus aliases.")
            self.adicionar(ativos, ativo, regra["aliases_ativo"])

    @staticmethod
    def adicionar(indice, nome, aliases):
        for alias in [nome, *aliases]:
            normalizado = chave(alias)
            if normalizado in indice and indice[normalizado] != nome:
                raise ErroPlanilha(f'O nome "{alias}" tem mais de um mapeamento. Revise a matriz.')
            indice[normalizado] = nome

    def local(self, valor):
        return self.unidades.get(chave(valor))

    def fonte(self, valor):
        return self.fontes.get(chave(valor))

    def ativo(self, local, fonte, valor):
        return self.ativos.get((local, fonte), {}).get(chave(valor))


def ler_responsabilidade(leitura, inicio, fim, indice):
    primeira, ultima = ler_vigencia(leitura, inicio, fim)
    local_bruto = leitura.campo("unidade", 120)
    fonte_bruta = leitura.campo("fonte", 140)
    ativo_bruto = leitura.campo("ativo", 120)
    local = indice.local(local_bruto) if local_bruto not in {"", "*"} else ""
    fonte = indice.fonte(fonte_bruta) if fonte_bruta not in {"", "*"} else ""
    ativo = indice.ativo(local, fonte, ativo_bruto) if ativo_bruto else ""
    if local is None or fonte is None or ativo is None or local and fonte and (local, fonte) not in indice.ativos:
        leitura.falhar("Use uma unidade, fonte e ativo cadastrados na matriz.")
    papel = chave(leitura.campo("papel", 20, True))
    if papel not in PAPEIS:
        leitura.falhar("Use os papéis Envia, Esclarece, Revisa ou Substituto.")
    return {
        "unidade": local, "fonte": fonte, "ativo": ativo, "papel": papel,
        "pessoa": leitura.campo("pessoa", 140, True), "departamento": leitura.campo("departamento", 120),
        "aliases": leitura.aliases("aliases"), "inicio": primeira, "fim": ultima,
    }


def ler_evento(leitura, inicio, fim, indice):
    primeira = data(leitura.linha.campos.get("inicio"), leitura.epoca)
    ultima = data(leitura.linha.campos.get("fim"), leitura.epoca)
    local_bruto = leitura.campo("unidade", 120)
    local = indice.local(local_bruto) if local_bruto not in {"", "*"} else ""
    if (
        local is None or not primeira or not ultima or primeira > ultima
        or primeira.replace(day=1) < inicio or ultima.replace(day=1) > fim
    ):
        leitura.falhar("Confira a unidade e escolha datas dentro do inventário.")
    return {"unidade": local, "inicio": primeira, "fim": ultima, "descricao": leitura.campo("descricao", 250, True)}
