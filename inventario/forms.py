import unicodedata

from django import forms
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm
from django.core.validators import MaxLengthValidator
from openpyxl.utils.cell import column_index_from_string

from .middleware import LIMITE_ARQUIVO
from .leitura import MAX_PROCURA, ano_valido
from .models import Achado, ItemEsperado, Registro, Usuario
from .normalizacao import rotulo_mes
from .planilhas import MAX_COLUNAS, MAX_LINHAS


QUALIDADES = (
    ("A", "A · Evidência primária"), ("B", "B · Referência documental"),
    ("C", "C · Registro informado"), ("D", "D · Estimativa justificada"), ("E", "E · Não comprovado"),
)


def nome_login(valor):
    return unicodedata.normalize("NFKC", str(valor or "")[:150]).strip().casefold()


class FormularioLogin(AuthenticationForm):
    def __init__(self, request=None, *args, **kwargs):
        super().__init__(request, *args, **kwargs)
        self.label_suffix = ""
        self.fields["username"].label = "Usuário"
        self.fields["username"].widget.attrs.update(placeholder="Digite seu usuário", autocapitalize="none", spellcheck="false")
        self.fields["password"].label = "Senha"
        self.fields["password"].max_length = 128
        self.fields["password"].validators.append(MaxLengthValidator(128))
        self.fields["password"].widget.attrs.update(placeholder="Digite sua senha", maxlength=128)

    def clean_username(self):
        return nome_login(self.cleaned_data["username"])

    error_messages = {
        "invalid_login": "Confira o usuário e a senha e tente novamente.",
        "inactive": "Confira o usuário e a senha e tente novamente.",
    }


class FormularioColaborador(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = Usuario
        fields = ("first_name", "username")
        labels = {"first_name": "Nome", "username": "Usuário"}
        help_texts = {"username": "Use letras, números ou @ . + - _"}

    def __init__(self, empresa, *args, **kwargs):
        super().__init__(*args, label_suffix="", **kwargs)
        self.instance.empresa = empresa
        self.instance.perfil = Usuario.Perfil.COLABORADOR
        self.fields["username"].widget.attrs.pop("autofocus", None)
        self.fields["username"].widget.attrs.update(autocapitalize="none", spellcheck="false")
        self.fields["password1"].help_text = "Use uma senha de 12 a 128 caracteres."
        self.fields["password2"].help_text = ""
        for campo in ("password1", "password2"):
            self.fields[campo].validators.append(MaxLengthValidator(128))
            self.fields[campo].widget.attrs["maxlength"] = 128

    def clean_username(self):
        self.cleaned_data["username"] = nome_login(self.cleaned_data["username"])
        return super().clean_username()


class FormularioEnvio(forms.Form):
    extensoes = (".xlsx",)
    arquivo = forms.FileField(
        label="Planilha Excel",
        widget=forms.ClearableFileInput(attrs={"accept": ".xlsx", "class": "input-arquivo"}),
        error_messages={"required": "Selecione um arquivo .xlsx."},
    )

    def clean_arquivo(self):
        arquivo = self.cleaned_data["arquivo"]
        if arquivo.size > LIMITE_ARQUIVO or not arquivo.name.lower().endswith(self.extensoes):
            raise forms.ValidationError(f"Envie um arquivo {' ou '.join(self.extensoes)} com até 4 MiB.")
        return arquivo


class FormularioColeta(FormularioEnvio):
    extensoes = (".xlsx", ".csv")
    arquivo = forms.FileField(
        label="Escolher planilha", widget=forms.ClearableFileInput(attrs={"accept": ".xlsx,.csv", "class": "input-arquivo"}),
        error_messages={"required": "Selecione a planilha da empresa."},
    )
    aba = forms.CharField(label="Nome da aba", max_length=31, required=False)
    cabecalho = forms.IntegerField(label="Linha do cabeçalho", min_value=0, max_value=MAX_LINHAS + 20, required=False,
                                   help_text=f"Deixe vazio para detectar nas primeiras {MAX_PROCURA} linhas ou use 0 se não houver cabeçalho.")
    unidade = forms.CharField(label="Coluna da unidade operacional", max_length=2, required=False)
    fonte = forms.CharField(label="Coluna da atividade ou fonte", max_length=2, required=False)
    periodo = forms.CharField(label="Coluna do período", max_length=2, required=False)
    quantidade = forms.CharField(label="Coluna da quantidade", max_length=2, required=False)
    medida = forms.CharField(label="Coluna da unidade de medida", max_length=2, required=False)
    local_fixo = forms.CharField(label="Unidade operacional de todo o arquivo", max_length=120, required=False)
    fonte_fixa = forms.CharField(label="Atividade de todo o arquivo", max_length=140, required=False)
    medida_fixa = forms.CharField(label="Unidade de medida de todo o arquivo", max_length=30, required=False)
    ano = forms.CharField(label="Ano de referência", max_length=4, required=False)

    def clean(self):
        dados = super().clean()
        colunas = {}
        for campo in ("unidade", "fonte", "periodo", "quantidade", "medida"):
            valor = dados.get(campo, "")
            if not valor:
                continue
            try:
                posicao = column_index_from_string(valor.upper())
            except ValueError:
                posicao = 0
            if not 1 <= posicao <= MAX_COLUNAS or posicao - 1 in colunas.values():
                self.add_error(campo, "Use uma letra de coluna válida e diferente das demais, como A ou B.")
            else:
                colunas[campo] = posicao - 1
        contexto = {chave: dados[campo] for chave, campo in (
            ("unidade", "local_fixo"), ("fonte", "fonte_fixa"), ("medida", "medida_fixa"),
        ) if dados.get(campo)}
        for campo in colunas.keys() & contexto.keys():
            self.add_error(campo, "Escolha uma coluna ou informe um valor para o arquivo inteiro.")
        if dados.get("ano"):
            ano = ano_valido(dados["ano"])
            if not ano:
                self.add_error("ano", "Informe um ano com quatro dígitos.")
            else:
                contexto["ano"] = ano
        dados["orientacao"] = {k: v for k, v in (
            ("aba", dados.get("aba")), ("colunas", colunas), ("contexto", contexto),
            ("cabecalho", dados.get("cabecalho")),
        ) if v or k == "cabecalho" and v == 0}
        return dados


class FiltrosRegistros(forms.Form):
    q = forms.CharField(label="Busca", required=False, max_length=90,
                        widget=forms.TextInput(attrs={"placeholder": "Unidade, fonte, ativo…"}))
    unidade = forms.ChoiceField(label="Unidade", required=False)
    fonte = forms.ChoiceField(label="Fonte", required=False)
    periodo = forms.ChoiceField(label="Mês", required=False)
    situacao = forms.ChoiceField(
        label="Situação", required=False, choices=[("", "Todas as situações"), *ItemEsperado.Situacao.choices],
    )
    departamento = forms.ChoiceField(label="Departamento", required=False)
    remetente = forms.ChoiceField(label="Remetente", required=False)
    qualidade = forms.ChoiceField(label="Evidência", required=False, choices=[("", "Qualquer nível"), *QUALIDADES])

    def __init__(self, inventario, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.label_suffix = ""
        regras = inventario.regras.all()
        registros = Registro.objects.filter(lote__inventario=inventario, arquivado=False).order_by()
        for campo, opcoes, padrao in (
            ("unidade", {r.unidade for r in regras}, "Todas as unidades"),
            ("fonte", {r.fonte for r in regras}, "Todas as fontes"),
            ("departamento", {r.departamento for r in regras} |
             set(inventario.responsabilidades.values_list("departamento", flat=True)) |
             set(registros.values_list("departamento", flat=True).distinct()), "Todos os departamentos"),
            ("remetente", set(registros.values_list("remetente", flat=True).distinct()), "Todos os remetentes"),
        ):
            self.fields[campo].choices = [("", padrao)] + [(v, v) for v in sorted(opcoes) if v]
        self.fields["periodo"].choices = [("", "Todos os meses")] + [
            (m.strftime("%Y-%m"), rotulo_mes(m)) for m in inventario.competencias()
        ]


class FiltrosAchados(forms.Form):
    q = forms.CharField(label="Busca", required=False, max_length=90,
                        widget=forms.TextInput(attrs={"placeholder": "Unidade, regra ou descrição…"}))
    estado = forms.ChoiceField(label="Estado", required=False, choices=[
        ("", "Ocorrências atuais"), ("encerrados", "Ocorrências encerradas"), ("todos", "Todas as ocorrências"),
    ])
    gravidade = forms.ChoiceField(label="Gravidade", required=False,
                                 choices=[("", "Todas as gravidades"), *Achado.Gravidade.choices])
