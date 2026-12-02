from django import forms

from .comprovantes import CAMPOS_ATIVIDADE, EXTENSOES, MENSAGEM_ANEXAR, comprovante_valido, ler_documento
from .leitura import competencia
from .normalizacao import chave, data, quantidade, texto
from .planilhas import ErroPlanilha
from .revisao import CAMPOS_EDITAVEIS, CAMPOS_LANCAMENTO, dados_do_item
from .validacao import TIPOS_VALOR


REFERENCIAS = ("evidencia", "tipo_evidencia", "evidencia_periodo", "evidencia_unidade")
RECARGA = ("ordem_servico", "equipamento_servico", "gas", "recuperado")
DOCUMENTACAO = REFERENCIAS + RECARGA + ("tipo_valor", "metodo_estimativa")
CONTEXTO = ("unidade", "fonte", "ativo", "periodo")
CORRECOES = {
    "R03": ("quantidade", "medida", "tipo_valor"), "R04": ("medida", "quantidade"),
    "R05": ("medida",), "R06": ("quantidade", "medida", *REFERENCIAS),
    "R07": ("quantidade", "medida", *REFERENCIAS), "R08": ("quantidade", *RECARGA),
    "R09": ("tipo_valor", "metodo_estimativa", *REFERENCIAS),
    "R10": ("remetente", "canal"), "R11": ("recebido",), "R12": ("periodo",),
    "R13": (*CONTEXTO, "medida", "quantidade"), "R14": (*CONTEXTO, "medida", "quantidade", "tipo_valor"),
    "R15": ("quantidade", "tipo_valor"), "R16": ("quantidade", "tipo_valor"), "R18": ("id",),
    "R19": (*REFERENCIAS, *RECARGA), "R20": ("recebido",), "R21": ("departamento", "remetente"),
    "R22": ("tipo_valor", "quantidade"), "R23": CAMPOS_ATIVIDADE,
}
ROTULOS = {
    "unidade": ("Unidade operacional", 120), "fonte": ("Fonte ou atividade", 140), "ativo": ("Ativo ou medidor", 120),
    "periodo": ("Competência", 32), "quantidade": ("Quantidade", 48), "medida": ("Unidade de medida", 30),
    "id": ("ID informado pela origem", 180), "departamento": ("Departamento", 120), "remetente": ("Remetente", 180),
    "canal": ("Canal de envio", 80), "recebido": ("Data de recebimento", 32), "observacao": ("Observação", 1000),
    "evidencia": ("Número ou referência do documento", 180), "tipo_evidencia": ("Tipo de evidência", 24),
    "evidencia_periodo": ("Competência do documento", 32), "evidencia_unidade": ("Unidade no documento", 120),
    "ordem_servico": ("Número da ordem de serviço", 180), "equipamento_servico": ("Equipamento da OS", 180),
    "gas": ("Tipo de refrigerante", 40), "recuperado": ("Massa recuperada em kg", 48),
    "tipo_valor": ("Tipo de valor", 25), "metodo_estimativa": ("Método da estimativa", 1000),
}
OPCOES_VALOR = [
    ("", "Informado"), ("medido", "Medido"), ("estimado", "Estimado"),
    ("zero", "Zero confirmado"), ("nao se aplica", "Não se aplica"),
]


class FormularioRevisaoPortal(forms.Form):
    motivo = forms.CharField(label="Justificativa", max_length=2000, widget=forms.Textarea(attrs={"rows": 3}))
    versao = forms.IntegerField(min_value=1, widget=forms.HiddenInput)

    def __init__(self, inventario, alvo, acao, exige_comprovante, *args, **kwargs):
        super().__init__(*args, label_suffix="", **kwargs)
        self.alvo = alvo
        self.acao = acao
        self.exige_comprovante = exige_comprovante
        self.initial["versao"] = inventario.versao
        registro = alvo.registro
        dados = registro.campos["dados"] | registro.revisao if registro else dados_do_item(alvo.item) if alvo.item else {}
        self.dados_anteriores = dados
        self.campos_edicao = self.campos_da_acao()
        if exige_comprovante and acao in {"corrigir", "confirmar", "informar", "aprovar"}:
            self.campos_edicao = tuple(dict.fromkeys((*self.campos_edicao, *REFERENCIAS)))
        obrigatorios = {"quantidade", "medida"} if acao == "informar" else set()
        if acao == "corrigir" and alvo.codigo == "R07":
            obrigatorios = {"quantidade", "medida"}
        if acao == "corrigir" and alvo.codigo == "R23":
            obrigatorios = set(CAMPOS_ATIVIDADE) - {"ativo"}
        for campo in self.campos_edicao:
            rotulo, limite = ROTULOS[campo]
            inicial = self.valor_inicial(campo)
            self.initial[campo] = inicial
            if campo == "tipo_valor":
                self.fields[campo] = forms.ChoiceField(label=rotulo, choices=OPCOES_VALOR, required=False)
            elif campo == "tipo_evidencia":
                self.fields[campo] = forms.ChoiceField(label=rotulo, required=False, choices=[
                    ("", "A definir"), ("primaria", "Primária"), ("documental", "Documental"), ("registro manual", "Registro manual"),
                ])
            else:
                self.fields[campo] = forms.CharField(label=rotulo, max_length=limite, required=campo in obrigatorios)
            if campo in {"periodo", "evidencia_periodo"}:
                self.fields[campo].widget.attrs["placeholder"] = "AAAA-MM"
            elif campo == "recebido":
                self.fields[campo].widget.attrs["placeholder"] = "DD/MM/AAAA"
            elif campo in {"quantidade", "recuperado"}:
                self.fields[campo].widget.attrs.update(inputmode="decimal", placeholder="Ex.: 1250,50")

        permite_matriz = acao == "corrigir" and (not alvo.codigo or alvo.codigo in {"R12", "R13", "R14", "R17", "R23"})
        if permite_matriz:
            self.fields["incluir_na_matriz"] = forms.BooleanField(
                label="Vincular esta combinação como aplicável nesta competência", required=False,
                help_text="Use para uma combinação legítima. Se ela ainda estiver fora da matriz, o portal cria o vínculo para este mês.",
            )
        if acao == "selecionar":
            self.fields["candidato"] = forms.ChoiceField(label="Lançamento a manter", choices=[
                (str(r.id), f"{r.quantidade or 'Valor pendente'} {r.medida} · {r.lote.nome} · {r.aba}, linha {r.linha}")
                for r in alvo.candidatos
            ])
        if acao in {"corrigir", "documentar", "confirmar", "informar", "aprovar"}:
            obrigatorio = exige_comprovante and acao != "documentar" and (
                not registro or not comprovante_valido(registro)
            )
            self.fields["comprovante"] = forms.FileField(
                label="Comprovante do valor", required=obrigatorio,
                widget=forms.ClearableFileInput(attrs={"accept": ",".join(EXTENSOES), "class": "input-arquivo"}),
                help_text="Nota fiscal, extrato, conta de luz ou outro comprovante. PDF, PNG ou JPEG de até 4 MiB.",
                error_messages={"required": MENSAGEM_ANEXAR},
            )
        self.order_fields(["versao", "candidato", *self.campos_edicao, "incluir_na_matriz", "comprovante", "motivo"])

    def campos_da_acao(self):
        acao, codigo = self.acao, self.alvo.codigo
        if acao == "corrigir":
            if codigo == "R17":
                usados = set(self.alvo.registro.campos["invalidos"])
                return tuple(c for c in CAMPOS_EDITAVEIS if c in usados or c in CONTEXTO)
            return CORRECOES.get(codigo, CAMPOS_LANCAMENTO + DOCUMENTACAO)
        if acao == "documentar":
            return REFERENCIAS + RECARGA if codigo == "R08" else (
                DOCUMENTACAO if codigo in {"R09", "R19", ""} else REFERENCIAS
            )
        if acao == "informar":
            return ("quantidade", "medida", "tipo_valor", "observacao", *REFERENCIAS)
        if acao == "confirmar":
            if codigo == "R09":
                return DOCUMENTACAO
            if codigo == "R07":
                return REFERENCIAS
        return ()

    def valor_inicial(self, campo):
        valor = self.dados_anteriores.get(campo)
        registro = self.alvo.registro
        if campo == "tipo_valor":
            tipo = TIPOS_VALOR.get(chave(valor), "")
            return "nao se aplica" if tipo == "nao_aplicavel" else tipo
        if campo in {"periodo", "evidencia_periodo"}:
            periodo = registro.periodo if registro and campo == "periodo" else competencia(valor)
            return periodo.strftime("%Y-%m") if periodo else texto(valor)
        if campo == "recebido" and registro and registro.recebido_em:
            return registro.recebido_em.strftime("%d/%m/%Y")
        return texto(valor)

    def clean_comprovante(self):
        arquivo = self.cleaned_data["comprovante"]
        if not arquivo:
            return None
        try:
            return ler_documento(arquivo)
        except ErroPlanilha as erro:
            raise forms.ValidationError(str(erro)) from erro

    def clean(self):
        dados = super().clean()
        alteracoes = {}
        for campo in self.campos_edicao:
            if campo not in dados or campo not in self.data:
                continue
            valor = dados[campo]
            confirmar_campo = self.acao == "informar" or (
                self.acao == "corrigir" and (
                    self.alvo.codigo == "R23" and campo in CAMPOS_ATIVIDADE
                    or self.alvo.codigo == "R04" and campo == "medida"
                    or self.alvo.codigo == "R22" and campo == "tipo_valor"
                )
            )
            if valor == self.initial[campo] and not confirmar_campo:
                continue
            if valor and campo in {"periodo", "evidencia_periodo"} and not competencia(valor):
                self.add_error(campo, "Use uma competência válida como 2026-08.")
                continue
            if valor and campo == "recebido" and not data(valor):
                self.add_error(campo, "Informe uma data válida.")
                continue
            if valor and campo in {"quantidade", "recuperado"}:
                numero = quantidade(valor)
                if numero is None or numero < 0:
                    self.add_error(campo, "Informe uma quantidade numérica não negativa.")
                    continue
            alteracoes[campo] = valor
        if self.acao == "corrigir" and not alteracoes and not dados.get("incluir_na_matriz") and not dados.get("comprovante"):
            if not self.errors:
                self.add_error(None, "Altere pelo menos um dado para registrar a correção.")
        if self.acao == "documentar" and not alteracoes and not dados.get("comprovante"):
            if not self.errors:
                self.add_error(None, "Informe a documentação ou anexe o comprovante.")
        dados["alteracoes"] = alteracoes
        return dados
