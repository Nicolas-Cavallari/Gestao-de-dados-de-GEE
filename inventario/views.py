from collections import Counter, defaultdict
from datetime import timedelta
from io import BytesIO
from uuid import UUID

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.contrib.auth.views import LoginView
from django.core.paginator import Paginator
from django.db import IntegrityError, transaction
from django.db.models import Case, Count, Exists, IntegerField, OuterRef, Prefetch, Q, Value, When
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.views.decorators.debug import sensitive_post_parameters
from django.views.decorators.http import require_http_methods, require_safe

from . import exportacao
from .comprovantes import desvios_conhecidos
from .forms import FiltrosAchados, FiltrosRegistros, FormularioColaborador, FormularioColeta, FormularioEnvio, FormularioLogin
from .forms import nome_login
from .formularios_revisao import FormularioRevisaoPortal
from .models import Achado, Comprovante, Decisao, Inventario, ItemEsperado, Lote, Registro, Responsabilidade, TentativaDeLogin
from .normalizacao import MESES
from .planilhas import XLSX, Arquivo, ErroPlanilha
from .revisao import ACOES_WEB, alvo_da_revisao, revisar_no_portal
from .servicos import configurar, exigir_admin, importar_coleta, importar_revisao
from .validacao import SITUACAO, vigentes


def consumir_tentativa(request):
    ip = request.META.get("REMOTE_ADDR", "")[:64]
    identificador = nome_login(request.POST.get("username"))
    limites = [(f"ip:{ip}", 60), (f"login:{ip}:{identificador}", 8)]
    agora = timezone.now()
    desde = agora - timedelta(minutes=10)
    with transaction.atomic():
        TentativaDeLogin.objects.filter(inicio__lt=desde).delete()
        for valor, limite in limites:
            chave = salted_hmac("ecorganiza.login", valor, algorithm="sha256").hexdigest()
            tentativa, _ = TentativaDeLogin.objects.get_or_create(chave=chave, defaults={"inicio": agora, "contagem": 0})
            if tentativa.contagem >= limite:
                return False
            tentativa.contagem += 1
            tentativa.save(update_fields=["contagem"])
    return True


class Entrada(LoginView):
    template_name = "inventario/login.html"
    authentication_form = FormularioLogin
    redirect_authenticated_user = True

    def post(self, request, *args, **kwargs):
        if not consumir_tentativa(request):
            return self.render_to_response(self.get_context_data(
                form=self.get_form(), limite_login="Muitas tentativas. Aguarde dez minutos para tentar novamente."
            ), status=429, headers={"Retry-After": "600"})
        return super().post(request, *args, **kwargs)


def inventarios_do(usuario):
    return Inventario.objects.filter(empresa_id=usuario.empresa_id).select_related("empresa")


def buscar_inventario(usuario, inventario_id):
    return get_object_or_404(inventarios_do(usuario), id=inventario_id)


def contexto(request, inventario=None, navegacao="painel", **extras):
    return {
        "inventario": inventario, "navegacao": navegacao, "lista_inventarios": inventarios_do(request.user),
        **extras,
    }


@login_required
@require_safe
def inicio(request):
    inventario = inventarios_do(request.user).first()
    if inventario:
        return redirect("painel", inventario.id)
    return render(request, "inventario/inicio.html", contexto(request))


@sensitive_post_parameters("password1", "password2")
@login_required
@require_http_methods(["GET", "HEAD", "POST"])
def usuarios(request):
    exigir_admin(request.user)
    empresa = request.user.empresa
    form = FormularioColaborador(empresa, request.POST if request.method == "POST" else None)
    if request.method == "POST" and form.is_valid():
        try:
            with transaction.atomic():
                colaborador = form.save()
        except IntegrityError:
            form.add_error("username", "Já existe uma conta com esse usuário.")
        else:
            messages.success(request, f"Colaborador {colaborador.username} cadastrado.")
            return redirect("usuarios")
    return render(request, "inventario/usuarios.html", contexto(
        request, inventarios_do(request.user).first(), "usuarios", form=form,
        contas=empresa.usuarios.order_by("username").only("username", "first_name", "perfil", "is_active"),
    ))


def itens_do(inventario):
    return ItemEsperado.objects.filter(regra__inventario=inventario).select_related("regra")


def filtrar_itens(itens, form):
    form.is_valid()
    campos = form.cleaned_data
    for campo, consulta in (
        ("unidade", "regra__unidade"), ("fonte", "regra__fonte"), ("situacao", "situacao"),
    ):
        if campos.get(campo):
            itens = itens.filter(**{consulta: campos[campo]})
    if campos.get("periodo"):
        itens = itens.filter(periodo=campos["periodo"] + "-01")
    if valor := campos.get("q"):
        itens = itens.filter(Q(regra__unidade__icontains=valor) | Q(regra__fonte__icontains=valor)
                             | Q(regra__ativo__icontains=valor))
    if departamento := campos.get("departamento"):
        atribuicoes = Responsabilidade.objects.filter(
            inventario_id=OuterRef("regra__inventario_id"), departamento=departamento,
            inicio__lte=OuterRef("periodo"), fim__gte=OuterRef("periodo"),
        ).filter(
            Q(unidade="") | Q(unidade=OuterRef("regra__unidade")),
            Q(fonte="") | Q(fonte=OuterRef("regra__fonte")),
            Q(ativo="") | Q(ativo=OuterRef("regra__ativo")),
        )
        com_departamento = Registro.objects.filter(item_id=OuterRef("pk"), arquivado=False, departamento=departamento)
        itens = itens.filter(Q(regra__departamento=departamento) | Exists(atribuicoes) | Exists(com_departamento))
    correspondencia = {campo: campos[campo] for campo in ("remetente", "qualidade") if campos.get(campo)}
    if correspondencia:
        itens = itens.filter(Exists(Registro.objects.filter(item_id=OuterRef("pk"), arquivado=False, **correspondencia)))
    return itens


def paginar(request, queryset, tamanho=20):
    pagina = Paginator(queryset, tamanho).get_page(request.GET.get("pagina"))
    query = request.GET.copy()
    query.pop("pagina", None)
    return pagina, query.urlencode()


@login_required
@require_safe
def painel(request, inventario_id):
    inventario = buscar_inventario(request.user, inventario_id)
    itens = itens_do(inventario)
    totais = Counter(dict(itens.order_by().values("situacao").annotate(total=Count("pk")).values_list("situacao", "total")))
    faltantes = totais[SITUACAO.FALTANTE]
    pendentes = faltantes + totais[SITUACAO.PENDENTE]
    verificados = totais[SITUACAO.VERIFICADO]
    aprovados = totais[SITUACAO.APROVADO]
    esperados = sum(totais.values()) - totais[SITUACAO.NAO_APLICAVEL]

    form = FiltrosRegistros(inventario, request.GET)
    filtrados = filtrar_itens(itens, form)
    linhas, query = paginar(request, filtrados.order_by("periodo", "regra__unidade", "regra__fonte", "regra__ativo"))
    unicos = [item.id for item in linhas if item.quantidade_registros == 1]
    registros = {r.item_id: r for r in Registro.objects.filter(item_id__in=unicos, arquivado=False).only(
        "id", "item_id", "quantidade", "medida", "qualidade", "tipo_valor",
    )}
    tabela = [{"item": item, "registro": registros.get(item.id)} for item in linhas]

    serie = defaultdict(Counter)
    for mes, situacao, contagem in filtrados.order_by().values("periodo", "situacao").annotate(
        total=Count("pk")
    ).values_list("periodo", "situacao", "total"):
        serie[mes][situacao] = contagem
    meses = inventario.competencias()
    if form.cleaned_data.get("periodo"):
        meses = [m for m in meses if m.strftime("%Y-%m") == form.cleaned_data["periodo"]]
    incluir_ano = inventario.inicio.year != inventario.fim.year
    grafico = [{
        "mes": MESES[m.month - 1].capitalize() + (f"/{m.year % 100:02}" if incluir_ano else ""),
        "verificados": serie[m][SITUACAO.VERIFICADO] + serie[m][SITUACAO.APROVADO],
        "pendencias": serie[m][SITUACAO.PENDENTE] + serie[m][SITUACAO.FALTANTE],
        "aguardando": serie[m][SITUACAO.AGUARDANDO],
    } for m in meses]
    por_regra = list(inventario.achados.filter(
        encerrado_em__isnull=True, gravidade__in=[Achado.Gravidade.REVISAO, Achado.Gravidade.BLOQUEIO]
    ).values("codigo", "titulo").annotate(total=Count("pk")).order_by("-total", "codigo")[:6])
    quarentena = Registro.objects.filter(
        lote__inventario=inventario, item__isnull=True, arquivado=False, campos__leitura__auxiliar__isnull=True,
    ).count()
    return render(request, "inventario/painel.html", contexto(
        request, inventario, filtros=form, tabela=tabela, pagina=linhas, query=query, grafico=grafico, regras_pendentes=por_regra,
        esperados=esperados, prontos=verificados + aprovados, aprovados=aprovados, pendentes=pendentes,
        faltantes=faltantes, recebidos=Registro.objects.filter(lote__inventario=inventario).count(),
        completude=round((verificados + aprovados) * 100 / esperados) if esperados else 0, quarentena=quarentena,
    ))


@login_required
@require_safe
def pendencias(request, inventario_id):
    inventario = buscar_inventario(request.user, inventario_id)
    form = FiltrosAchados(request.GET, label_suffix="")
    form.is_valid()
    filtros = form.cleaned_data
    achados = inventario.achados.select_related("aberto_em", "encerrado_em").defer(
        "aberto_em__original", "encerrado_em__original",
    )
    abertos = achados.filter(encerrado_em__isnull=True)
    resumo = Counter(dict(abertos.order_by().values("gravidade").annotate(total=Count("pk")).values_list("gravidade", "total")))
    if filtros.get("estado") != "todos":
        achados = achados.filter(encerrado_em__isnull=filtros.get("estado") != "encerrados")
    if valor := filtros.get("q"):
        achados = achados.filter(Q(unidade__icontains=valor) | Q(fonte__icontains=valor) | Q(codigo__icontains=valor)
                                 | Q(titulo__icontains=valor) | Q(descricao__icontains=valor))
    if filtros.get("gravidade"):
        achados = achados.filter(gravidade=filtros["gravidade"])
    achados = achados.order_by(Case(
        When(gravidade=Achado.Gravidade.BLOQUEIO, then=Value(0)),
        When(gravidade=Achado.Gravidade.REVISAO, then=Value(1)),
        default=Value(2), output_field=IntegerField(),
    ), "periodo", "unidade", "codigo", "pk")
    pagina, query = paginar(request, achados, 16)
    return render(request, "inventario/pendencias.html", contexto(
        request, inventario, "pendencias", filtros=form, pagina=pagina, query=query, resumo=resumo,
    ))


@login_required
@require_safe
def matriz(request, inventario_id):
    inventario = buscar_inventario(request.user, inventario_id)
    itens = itens_do(inventario).order_by("regra__unidade", "regra__fonte", "regra__ativo", "periodo")
    form = FiltrosRegistros(inventario, request.GET)
    itens = filtrar_itens(itens, form)
    meses = inventario.competencias()
    if form.cleaned_data.get("periodo"):
        meses = [m for m in meses if m.strftime("%Y-%m") == form.cleaned_data["periodo"]]
    matriz_por_regra = defaultdict(dict)
    for item in itens:
        matriz_por_regra[item.regra][item.periodo] = item
    linhas = [{"regra": regra, "meses": [por_mes.get(m) for m in meses]} for regra, por_mes in matriz_por_regra.items()]
    return render(request, "inventario/matriz.html", contexto(
        request, inventario, "matriz", filtros=form, meses=meses, linhas=linhas, situacoes=ItemEsperado.Situacao.choices,
    ))


def detalhe(request, inventario, item, registros, pagina="painel"):
    pagina_registros, query = paginar(request, registros.order_by("arquivado", "lote__versao", "aba", "linha"), 12)
    ids = [r.id for r in pagina_registros]
    consulta = Q(registro_id__in=ids)
    if item:
        consulta |= Q(item_id=item.id)
    achados = inventario.achados.filter(consulta).select_related("aberto_em", "encerrado_em").defer(
        "aberto_em__original", "encerrado_em__original"
    ).order_by("encerrado_em_id", "codigo")
    historico = Decisao.objects.filter(lote__inventario=inventario, registro_id__in=ids).select_related("lote__usuario").defer(
        "lote__original"
    ).order_by("-lote__versao", "id")
    if request.user.administra:
        historico = historico.prefetch_related(Prefetch(
            "lote__comprovantes", queryset=Comprovante.objects.defer("conteudo"),
        ))
    atribuicoes = vigentes(inventario.responsabilidades.all(), item) if item else []
    return render(request, "inventario/detalhe.html", contexto(
        request, inventario, pagina, item=item, pagina=pagina_registros, query=query, achados=achados,
        decisoes=historico, atribuicoes=atribuicoes,
    ))


@login_required
@require_safe
def detalhe_item(request, inventario_id, item_id):
    inventario = buscar_inventario(request.user, inventario_id)
    item = get_object_or_404(itens_do(inventario), pk=item_id)
    registros = item.registros.filter(lote__inventario=inventario).select_related("lote", "comprovante_atual").defer(
        "lote__original", "comprovante_atual__conteudo",
    )
    return detalhe(request, inventario, item, registros)


@login_required
@require_safe
def detalhe_registro(request, inventario_id, registro_id):
    inventario = buscar_inventario(request.user, inventario_id)
    registros = Registro.objects.filter(lote__inventario=inventario, id=registro_id).select_related(
        "item__regra", "lote", "comprovante_atual",
    ).defer("lote__original", "comprovante_atual__conteudo")
    registro = get_object_or_404(registros)
    return detalhe(request, inventario, registro.item, registros, "pendencias")


@login_required
@require_http_methods(["GET", "HEAD", "POST"])
def revisar(request, inventario_id, achado_id=None, registro_id=None):
    inventario = buscar_inventario(request.user, inventario_id)
    exigir_admin(request.user)
    origem = {"achado_id": achado_id, "registro_id": registro_id}
    alvo = alvo_da_revisao(inventario, **origem)
    opcoes = alvo.opcoes()
    if not opcoes:
        raise Http404
    acao = request.GET.get("acao") or opcoes[0]
    if acao not in opcoes:
        raise Http404
    desvio = desvios_conhecidos(inventario).exige_comprovante(alvo.registro, alvo.item)
    form = FormularioRevisaoPortal(
        inventario, alvo, acao, desvio, request.POST if request.method == "POST" else None,
        request.FILES if request.method == "POST" else None,
    )
    if request.method == "POST" and form.is_valid():
        dados = form.cleaned_data
        try:
            registro = revisar_no_portal(
                inventario.id, request.user, origem, acao, dados["versao"], dados["motivo"], dados["alteracoes"],
                arquivo=dados.get("comprovante"), candidato_id=UUID(dados["candidato"]) if dados.get("candidato") else None,
                incluir_na_matriz=dados.get("incluir_na_matriz", False),
            )
        except ErroPlanilha as erro:
            form.add_error(None, str(erro))
        else:
            messages.success(request, "Decisão registrada. As validações do inventário foram atualizadas.")
            if registro.item_id:
                return redirect("detalhe_item", inventario.id, registro.item_id)
            return redirect("detalhe_registro", inventario.id, registro.id)
    acoes = {
        opcao: "Confirmar valor informado" if opcao == "confirmar" and alvo.codigo == "R07" else ACOES_WEB[opcao]
        for opcao in opcoes
    }
    return render(request, "inventario/revisar.html", contexto(
        request, inventario, "pendencias", form=form, alvo=alvo, acoes=acoes, acao=acao, rotulo=acoes[acao], desvio=desvio,
    ))


@login_required
@require_safe
def baixar_comprovante(request, inventario_id, comprovante_id):
    inventario = buscar_inventario(request.user, inventario_id)
    exigir_admin(request.user)
    comprovante = get_object_or_404(
        Comprovante, id=comprovante_id, lote__inventario=inventario, registro__lote__inventario=inventario,
    )
    return FileResponse(BytesIO(comprovante.conteudo), as_attachment=True, filename=comprovante.nome,
                        content_type="application/octet-stream")


@login_required
@require_http_methods(["GET", "HEAD", "POST"])
def importacoes(request, inventario_id=None):
    inventario = buscar_inventario(request.user, inventario_id) if inventario_id else None
    tipos = [Lote.Tipo.COLETA, Lote.Tipo.CONFIGURACAO]
    if inventario:
        tipos.append(Lote.Tipo.REVISAO)
    classes = {tipo: FormularioColeta if tipo == Lote.Tipo.COLETA else FormularioEnvio for tipo in tipos}
    formularios = {tipo: classe(prefix=tipo, label_suffix="") for tipo, classe in classes.items()}
    if not inventario or request.method == "POST":
        exigir_admin(request.user)
    if request.method == "POST":
        tipo = request.POST.get("tipo")
        if tipo not in formularios:
            raise Http404
        form = formularios[tipo] = classes[tipo](request.POST, request.FILES, prefix=tipo, label_suffix="")
        if form.is_valid():
            enviado = form.cleaned_data["arquivo"]
            try:
                arquivo = Arquivo.recebido(enviado.name, enviado.read())
                if tipo == Lote.Tipo.CONFIGURACAO:
                    resultado = configurar(arquivo, request.user)
                elif tipo == Lote.Tipo.COLETA:
                    resultado = importar_coleta(
                        arquivo, inventario.id if inventario else None, request.user, form.cleaned_data["orientacao"],
                    )
                else:
                    resultado = importar_revisao(arquivo, inventario.id, request.user)
            except ErroPlanilha as erro:
                form.add_error("arquivo", str(erro))
            else:
                if resultado.repetido:
                    messages.info(request, f"Arquivo já recebido na versão {resultado.lote.versao}.")
                elif tipo == Lote.Tipo.CONFIGURACAO:
                    messages.success(request, f"{resultado.inventario.nome} criado com {resultado.lote.linhas} combinações na matriz.")
                else:
                    messages.success(request, f"{resultado.lote.linhas} linha(s) processadas na versão {resultado.lote.versao}.")
                return redirect("painel", resultado.inventario.id)
    lotes = inventario.lotes.defer("original").select_related("usuario") if inventario else Lote.objects.none()
    return render(request, "inventario/importacoes.html", contexto(
        request, inventario, "importacoes", formularios=formularios, lotes=lotes,
    ))


@login_required
@require_safe
def baixar_configuracao(request):
    exigir_admin(request.user)
    return FileResponse(exportacao.modelo_configuracao(), as_attachment=True, filename="modelo-configuracao.xlsx", content_type=XLSX)


@login_required
@require_safe
@transaction.atomic
def baixar(request, inventario_id, tipo):
    inventario = buscar_inventario(request.user, inventario_id)
    if tipo == "revisao":
        exigir_admin(request.user)
        arquivo = exportacao.modelo_revisao(inventario)
    elif tipo == "coleta":
        arquivo = exportacao.modelo_coleta(inventario)
    elif tipo in {"organizado", "aprovados"}:
        arquivo = exportacao.exportar_inventario(inventario, somente_aprovados=tipo == "aprovados")
    else:
        raise Http404
    return FileResponse(arquivo, as_attachment=True, filename=f"gee-{tipo}-{inventario.versao}.xlsx", content_type=XLSX)
