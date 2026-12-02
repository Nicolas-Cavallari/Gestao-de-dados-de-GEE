import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q
from django.utils.crypto import salted_hmac

from .normalizacao import meses_entre


class Empresa(models.Model):
    codigo = models.SlugField(max_length=60, unique=True)
    nome = models.CharField(max_length=160)

    def __str__(self):
        return self.nome


class Usuario(AbstractUser):
    class Perfil(models.TextChoices):
        ADMIN = "admin", "Administrador"
        COLABORADOR = "colaborador", "Colaborador"

    empresa = models.ForeignKey(Empresa, on_delete=models.PROTECT, related_name="usuarios")
    perfil = models.CharField(max_length=15, choices=Perfil.choices, default=Perfil.COLABORADOR)
    versao_sessao = models.PositiveIntegerField(default=0)

    @property
    def administra(self):
        return self.perfil == self.Perfil.ADMIN

    def _get_session_auth_hash(self, secret=None):
        return salted_hmac("ecorganiza.sessao", f"{self.password}:{self.versao_sessao}",
                           secret=secret, algorithm="sha256").hexdigest()


class TentativaDeLogin(models.Model):
    chave = models.CharField(max_length=64, primary_key=True)
    inicio = models.DateTimeField(db_index=True)
    contagem = models.PositiveIntegerField()


class Inventario(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    empresa = models.ForeignKey(Empresa, on_delete=models.PROTECT, related_name="inventarios")
    nome = models.CharField(max_length=120)
    inicio = models.DateField()
    fim = models.DateField()
    abordagem = models.CharField(max_length=240)
    prazo = models.PositiveSmallIntegerField()
    demonstracao = models.BooleanField(default=False)
    inferido = models.BooleanField(default=False)
    versao = models.PositiveIntegerField(default=0)
    analisado_em = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-inicio", "nome"]
        constraints = [
            models.UniqueConstraint(fields=["empresa", "nome"], name="nome_inventario_por_empresa"),
        ]

    def __str__(self):
        return self.nome

    def competencias(self):
        if self.inferido:
            return list(ItemEsperado.objects.filter(regra__inventario=self).order_by("periodo")
                        .values_list("periodo", flat=True).distinct())
        return meses_entre(self.inicio, self.fim)


class RegraDeColeta(models.Model):
    inventario = models.ForeignKey(Inventario, on_delete=models.PROTECT, related_name="regras")
    unidade = models.CharField(max_length=120)
    fonte = models.CharField(max_length=140)
    ativo = models.CharField(max_length=120, blank=True)
    departamento = models.CharField(max_length=120, blank=True)
    aliases_unidade = models.JSONField(default=list)
    aliases_fonte = models.JSONField(default=list)
    aliases_ativo = models.JSONField(default=list)
    medida = models.CharField(max_length=30)
    escopo = models.CharField(max_length=20, blank=True)
    justificativa_escopo = models.CharField(max_length=300, blank=True)
    inicio = models.DateField()
    fim = models.DateField()
    intervalo = models.PositiveSmallIntegerField(default=1)
    aplicavel = models.BooleanField(default=True)
    justificativa = models.CharField(max_length=300, blank=True)
    permite_zero = models.BooleanField(default=True)
    desvio = models.DecimalField(max_digits=6, decimal_places=4, null=True)
    evidencia = models.CharField(max_length=180, blank=True)
    recarga = models.BooleanField(default=False)
    gas = models.CharField(max_length=40, blank=True)

    class Meta:
        ordering = ["unidade", "fonte", "ativo"]
        constraints = [
            models.UniqueConstraint(fields=["inventario", "unidade", "fonte", "ativo"], name="chave_regra_de_coleta"),
        ]


class Responsabilidade(models.Model):
    inventario = models.ForeignKey(Inventario, on_delete=models.PROTECT, related_name="responsabilidades")
    unidade = models.CharField(max_length=120, blank=True)
    fonte = models.CharField(max_length=140, blank=True)
    ativo = models.CharField(max_length=120, blank=True)
    pessoa = models.CharField(max_length=140)
    departamento = models.CharField(max_length=120, blank=True)
    aliases = models.JSONField(default=list)
    papel = models.CharField(max_length=20)
    inicio = models.DateField()
    fim = models.DateField()


class Evento(models.Model):
    inventario = models.ForeignKey(Inventario, on_delete=models.PROTECT, related_name="eventos")
    unidade = models.CharField(max_length=120, blank=True)
    inicio = models.DateField()
    fim = models.DateField()
    descricao = models.CharField(max_length=250)


class ItemEsperado(models.Model):
    class Situacao(models.TextChoices):
        AGUARDANDO = "aguardando", "Aguardando envio"
        FALTANTE = "faltante", "Faltante"
        PENDENTE = "pendente", "Em revisão"
        VERIFICADO = "verificado", "Verificado"
        APROVADO = "aprovado", "Aprovado"
        NAO_APLICAVEL = "nao_aplicavel", "Não se aplica"

    regra = models.ForeignKey(RegraDeColeta, on_delete=models.PROTECT, related_name="itens")
    periodo = models.DateField()
    aplicabilidade_revisada = models.BooleanField(null=True, blank=True)
    situacao = models.CharField(max_length=16, choices=Situacao.choices, default=Situacao.AGUARDANDO)
    quantidade_registros = models.PositiveIntegerField(default=0)

    @property
    def aplicavel(self):
        if self.aplicabilidade_revisada is None:
            return self.regra.aplicavel
        return self.aplicabilidade_revisada

    class Meta:
        ordering = ["periodo", "regra_id"]
        constraints = [models.UniqueConstraint(fields=["regra", "periodo"], name="chave_item_esperado")]


class Lote(models.Model):
    class Tipo(models.TextChoices):
        CONFIGURACAO = "configuracao", "Configuração"
        COLETA = "coleta", "Dados de atividade"
        REVISAO = "revisao", "Decisões de revisão"
        REVISAO_WEB = "revisao_web", "Revisão no portal"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    inventario = models.ForeignKey(Inventario, on_delete=models.PROTECT, related_name="lotes")
    usuario = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="envios")
    tipo = models.CharField(max_length=13, choices=Tipo.choices)
    nome = models.CharField(max_length=180)
    sha256 = models.CharField(max_length=64)
    leitura = models.CharField(max_length=64, blank=True)
    original = models.BinaryField(editable=False)
    tamanho = models.PositiveIntegerField()
    linhas = models.PositiveIntegerField()
    versao = models.PositiveIntegerField()
    versao_motor = models.CharField(max_length=24)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-versao"]
        constraints = [
            models.UniqueConstraint(fields=["inventario", "tipo", "sha256", "leitura"], name="arquivo_leitura_por_inventario"),
            models.UniqueConstraint(fields=["inventario", "versao"], name="versao_unica_por_inventario"),
        ]


class Registro(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    lote = models.ForeignKey(Lote, on_delete=models.PROTECT, related_name="registros")
    item = models.ForeignKey(ItemEsperado, null=True, on_delete=models.PROTECT, related_name="registros")
    aba = models.CharField(max_length=31)
    linha = models.PositiveIntegerField()
    coluna = models.PositiveSmallIntegerField(default=0)
    id_original = models.CharField(max_length=180, blank=True)
    original = models.JSONField()
    campos = models.JSONField()
    quantidade = models.CharField(max_length=48, blank=True)
    medida = models.CharField(max_length=30, blank=True)
    fator = models.CharField(max_length=48, blank=True)
    periodo = models.DateField(null=True)
    recebido_em = models.DateField(null=True)
    remetente = models.CharField(max_length=180, blank=True)
    departamento = models.CharField(max_length=120, blank=True)
    canal = models.CharField(max_length=80, blank=True)
    qualidade = models.CharField(max_length=1, blank=True)
    tipo_valor = models.CharField(max_length=20, blank=True)
    revisao = models.JSONField(default=dict)
    comprovante_atual = models.ForeignKey("Comprovante", on_delete=models.PROTECT, null=True, related_name="+")
    confirmado = models.BooleanField(default=False)
    aprovado = models.BooleanField(default=False)
    arquivado = models.BooleanField(default=False)

    class Meta:
        ordering = ["lote__versao", "aba", "linha"]
        constraints = [models.UniqueConstraint(fields=["lote", "aba", "linha", "coluna"], name="origem_unica_por_lote")]
        indexes = [models.Index(fields=["item", "arquivado", "qualidade"])]


class Comprovante(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    registro = models.ForeignKey(Registro, on_delete=models.PROTECT, related_name="comprovantes")
    lote = models.ForeignKey(Lote, on_delete=models.PROTECT, related_name="comprovantes")
    nome = models.CharField(max_length=180)
    sha256 = models.CharField(max_length=64)
    tamanho = models.PositiveIntegerField()
    conteudo = models.BinaryField(editable=False)
    identidade = models.CharField(max_length=64)

    class Meta:
        ordering = ["-lote__versao"]


class Achado(models.Model):
    class Gravidade(models.TextChoices):
        BLOQUEIO = "bloqueio", "Bloqueio"
        REVISAO = "revisao", "Revisão"
        INFO = "info", "Registro"

    inventario = models.ForeignKey(Inventario, on_delete=models.PROTECT, related_name="achados")
    aberto_em = models.ForeignKey(Lote, on_delete=models.PROTECT, related_name="achados_abertos")
    encerrado_em = models.ForeignKey(Lote, on_delete=models.PROTECT, null=True, related_name="achados_encerrados")
    item = models.ForeignKey(ItemEsperado, on_delete=models.PROTECT, null=True, related_name="achados")
    registro = models.ForeignKey(Registro, on_delete=models.PROTECT, null=True, related_name="achados")
    chave = models.CharField(max_length=64)
    codigo = models.CharField(max_length=4)
    gravidade = models.CharField(max_length=10, choices=Gravidade.choices)
    titulo = models.CharField(max_length=100)
    descricao = models.TextField()
    acao = models.TextField(blank=True)
    tratamento = models.CharField(max_length=40, blank=True)
    unidade = models.CharField(max_length=180, blank=True)
    fonte = models.CharField(max_length=180, blank=True)
    periodo = models.DateField(null=True)
    referencias = models.JSONField(default=list)

    class Meta:
        indexes = [models.Index(fields=["inventario", "encerrado_em", "gravidade", "codigo"])]
        constraints = [
            models.UniqueConstraint(fields=["inventario", "chave"], condition=Q(encerrado_em__isnull=True),
                                    name="um_achado_aberto_por_chave"),
        ]


class Decisao(models.Model):
    lote = models.ForeignKey(Lote, on_delete=models.PROTECT, related_name="decisoes")
    registro = models.ForeignKey(Registro, on_delete=models.PROTECT, related_name="decisoes")
    linha = models.PositiveIntegerField(null=True)
    acao = models.CharField(max_length=24)
    motivo = models.TextField()
    anterior = models.JSONField()
    posterior = models.JSONField()
    automatica = models.BooleanField(default=False)

    class Meta:
        ordering = ["lote__versao", "id"]
