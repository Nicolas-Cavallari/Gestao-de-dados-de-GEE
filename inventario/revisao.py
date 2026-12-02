"""Decisões do administrador, com revalidação e histórico na mesma transação."""

import json
from dataclasses import dataclass
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone

from .comprovantes import CAMPOS_ATIVIDADE, MENSAGEM_ANEXAR, comprovante_valido, desvios_conhecidos, identidade
from .configuracao import IndiceDeRegras
from .leitura import competencia
from .models import Achado, Comprovante, ItemEsperado, Lote, Registro, RegraDeColeta
from .normalizacao import quantidade, texto, unidade
from .planilhas import Arquivo, ErroPlanilha, Linha
from .servicos import LIMITE_REGISTROS, LIMITE_TOTAL, analisar, aplicar_alteracoes, carregar_registros, decisao, estado, exigir_admin
from .servicos import gravar_lote, inventario_para_edicao, registrar_linha
from .validacao import METADADOS_REVISAO


CAMPOS_LANCAMENTO = (*CAMPOS_ATIVIDADE, "id", "departamento", "remetente", "canal", "recebido", "observacao")
CAMPOS_EDITAVEIS = CAMPOS_LANCAMENTO + METADADOS_REVISAO
ACOES_WEB = {
    "corrigir": "Corrigir lançamento", "confirmar": "Confirmar com justificativa", "documentar": "Completar evidência",
    "selecionar": "Manter um lançamento", "informar": "Informar valor faltante", "dispensar": "Marcar como não aplicável",
    "arquivar": "Arquivar lançamento", "aprovar": "Aprovar lançamento",
}
CONFIRMAVEIS = {"R07", "R09", "R10", "R16", "R21"}
REGRAS_DOCUMENTAIS = {"R06", "R08", "R09", "R19"}


@dataclass(frozen=True)
class Alvo:
    achado: Achado | None
    item: ItemEsperado | None
    registro: Registro | None
    candidatos: tuple = ()

    @property
    def codigo(self):
        return self.achado.codigo if self.achado else ""

    def opcoes(self):
        codigo = self.codigo
        if self.achado and self.achado.encerrado_em_id:
            return ()
        if codigo == "R01":
            return ("informar", "dispensar") if self.item and not self.candidatos else ()
        if codigo == "R02":
            return ("selecionar",) if len(self.candidatos) > 1 else ()
        if not self.registro or self.registro.arquivado:
            return ()
        if codigo == "R24" or self.registro.campos.get("leitura", {}).get("auxiliar"):
            return ("arquivar",)
        if codigo == "R07" and self.achado.gravidade == Achado.Gravidade.INFO:
            return ("corrigir", "documentar")
        if codigo in REGRAS_DOCUMENTAIS:
            acoes = ("documentar", "corrigir", "arquivar")
            return acoes + ("confirmar",) if codigo == "R09" and self.registro.tipo_valor == "estimado" else acoes
        if codigo in CONFIRMAVEIS:
            return ("confirmar", "corrigir", "arquivar")
        if codigo == "R14" and self.item and len(self.candidatos) <= 1:
            return ("corrigir", "dispensar", "arquivar")
        if codigo:
            return ("corrigir", "arquivar")
        return ("corrigir", "documentar", "aprovar", "arquivar")


def alvo_da_revisao(inventario, *, achado_id=None, registro_id=None):
    registros = Registro.objects.filter(lote__inventario=inventario).select_related(
        "item__regra", "lote", "comprovante_atual",
    ).defer("lote__original", "comprovante_atual__conteudo")
    item = achado = registro = None
    candidatos = ()
    if achado_id is not None:
        achado = get_object_or_404(inventario.achados.select_related("item__regra"), pk=achado_id)
        item = achado.item
        referencia = achado.registro_id or (achado.referencias[0]["id"] if achado.referencias else None)
        if referencia and achado.codigo != "R02":
            registro = registros.filter(pk=referencia).first()
        if item and achado.codigo in {"R01", "R02", "R14"}:
            candidatos = tuple(registros.filter(item_id=item.pk, arquivado=False))
    elif registro_id is not None:
        registro = get_object_or_404(registros, pk=registro_id)
    else:
        raise Http404
    if registro and not item:
        item = registro.item
    return Alvo(achado, item, registro, candidatos)


def dados_do_item(item):
    regra = item.regra
    return {
        "unidade": regra.unidade, "fonte": regra.fonte, "ativo": regra.ativo, "periodo": item.periodo.isoformat(),
        "medida": regra.medida, "departamento": regra.departamento,
    }


def vincular_matriz(inventario, dados):
    periodo = competencia(dados.get("periodo"))
    hoje = timezone.localdate()
    if not periodo or not 1900 <= periodo.year or periodo > hoje:
        raise ErroPlanilha("Informe um período válido para vincular o lançamento à matriz.")
    if not inventario.inferido and not inventario.inicio <= periodo <= inventario.fim:
        raise ErroPlanilha("Escolha uma competência dentro do período do inventário.")
    local, fonte, ativo = [texto(dados.get(campo)) for campo in ("unidade", "fonte", "ativo")]
    medida = unidade(dados.get("medida"))
    if not local or not fonte or not medida:
        raise ErroPlanilha("Informe unidade operacional, fonte e unidade de medida para vincular à matriz.")
    regras = list(inventario.regras.all())
    indice = IndiceDeRegras([{
        campo: getattr(regra, campo) for campo in ("unidade", "fonte", "ativo", "aliases_unidade", "aliases_fonte", "aliases_ativo")
    } for regra in regras])
    local = indice.local(local) or local
    fonte = indice.fonte(fonte) or fonte
    ativo = indice.ativo(local, fonte, ativo) or ativo
    regra = next((r for r in regras if (r.unidade, r.fonte, r.ativo) == (local, fonte, ativo)), None)
    if regra is None:
        existentes = set(indice.ativos.get((local, fonte), {}).values())
        if existentes and (not ativo or "" in existentes):
            raise ErroPlanilha("Use a granularidade já cadastrada para esta fonte, por total ou por ativo.")
        if len(regras) >= 400:
            raise ErroPlanilha("A matriz atingiu o limite de 400 fontes por unidade e ativo.")
        regra = RegraDeColeta.objects.create(
            inventario=inventario, unidade=local, fonte=fonte, ativo=ativo, medida=medida,
            inicio=periodo, fim=periodo, desvio=Decimal("0.50") if inventario.inferido else None,
        )
    item = regra.itens.filter(periodo=periodo).first()
    if item is None:
        if ItemEsperado.objects.filter(regra__inventario=inventario).count() >= 5_000:
            raise ErroPlanilha("A matriz atingiu o limite de 5.000 combinações.")
        item = ItemEsperado.objects.create(regra=regra, periodo=periodo, aplicabilidade_revisada=True)
    elif not item.aplicavel:
        item.aplicabilidade_revisada = True
        item.save(update_fields=["aplicabilidade_revisada"])
    if inventario.inferido:
        inventario.inicio, inventario.fim = min(inventario.inicio, periodo), max(inventario.fim, periodo)
    if periodo < regra.inicio or periodo > regra.fim:
        regra.inicio, regra.fim = min(regra.inicio, periodo), max(regra.fim, periodo)
        regra.save(update_fields=["inicio", "fim"])
    return item


def medidas_informadas(registro):
    dados = registro.campos["dados"] | registro.revisao
    valor = quantidade(dados.get("quantidade"))
    if valor is None or valor < 0 or not texto(dados.get("medida")):
        raise ErroPlanilha("Informe uma quantidade numérica e a unidade de medida para comparar com o comprovante.")
    return "zero" if valor == 0 else "medido"


def armazenar_comprovante(lote, registro, arquivo):
    tamanho = len(arquivo.conteudo)
    total = Comprovante.objects.filter(lote__inventario=lote.inventario).aggregate(soma=Sum("tamanho", default=0))["soma"]
    if total + tamanho > LIMITE_TOTAL:
        raise ErroPlanilha("O inventário atingiu o limite de armazenamento de comprovantes.")
    return Comprovante.objects.create(
        lote=lote, registro=registro, nome=arquivo.nome, sha256=arquivo.sha256, tamanho=tamanho,
        conteudo=arquivo.conteudo, identidade=identidade(registro),
    )


def criar_registro_manual(lote, campos, registros):
    if Registro.objects.filter(lote__inventario=lote.inventario).count() >= LIMITE_REGISTROS:
        raise ErroPlanilha(f"O inventário atingiu o limite de {LIMITE_REGISTROS} registros.")
    registro = registrar_linha(lote, Linha("Portal", 1, campos, list(campos.items()), {}), None)
    registro.save(force_insert=True)
    registros.append(registro)
    return registro


@transaction.atomic
def revisar_no_portal(inventario_id, usuario, origem, acao, versao, motivo, alteracoes, arquivo=None,
                      candidato_id=None, incluir_na_matriz=False):
    exigir_admin(usuario)
    inventario = inventario_para_edicao(inventario_id, usuario)
    if inventario.versao != versao:
        raise ErroPlanilha("O inventário mudou durante a revisão. Abra a ocorrência novamente e confira a versão atual.")
    alvo = alvo_da_revisao(inventario, **origem)
    if acao not in alvo.opcoes():
        raise ErroPlanilha("Esta ação deixou de estar disponível para o lançamento.")
    motivo = texto(motivo)
    if not motivo or len(motivo) > 2000 or set(alteracoes).difference(CAMPOS_EDITAVEIS):
        raise ErroPlanilha("Informe uma justificativa e revise os campos da decisão.")
    if incluir_na_matriz and acao != "corrigir" or arquivo and acao in {"arquivar", "selecionar", "dispensar"}:
        raise ErroPlanilha("Confira os dados permitidos para esta ação.")

    registros = carregar_registros(inventario)
    por_id = {r.id: r for r in registros}
    if acao == "selecionar":
        if candidato_id not in {r.id for r in alvo.candidatos}:
            raise ErroPlanilha("Selecione um lançamento ativo deste conflito.")
        registro = por_id[candidato_id]
    else:
        registro = por_id.get(alvo.registro.id) if alvo.registro else None
    anterior = estado(registro) if registro else {"existia": False}
    anterior["aplicabilidade"] = alvo.item.aplicavel if alvo.item else None
    desvios = desvios_conhecidos(inventario)
    exige_comprovante = desvios.exige_comprovante(registro, alvo.item)
    dados_decisao = {
        "versao": versao, "acao": acao, "motivo": motivo,
        "registro": str(registro.id) if registro else "", "item": alvo.item.id if alvo.item else None,
        "ocorrencia": alvo.achado.id if alvo.achado else None, "alteracoes": alteracoes,
        "comprovante": arquivo.sha256 if arquivo else None,
    }
    lote = gravar_lote(
        inventario, usuario, Arquivo("Revisão no portal.json", json.dumps(dados_decisao, ensure_ascii=False).encode()),
        Lote.Tipo.REVISAO_WEB, 1,
    )
    historico = []
    aprovados = set()

    if acao in {"informar", "dispensar"} and registro is None:
        campos = dados_do_item(alvo.item) | alteracoes
        if acao == "dispensar":
            campos |= {"quantidade": "", "tipo_valor": "nao se aplica", "justificativa": motivo}
        registro = criar_registro_manual(lote, campos, registros)
    elif alteracoes:
        aplicar_alteracoes(registro, alteracoes)

    if incluir_na_matriz:
        destino = vincular_matriz(inventario, registro.campos["dados"] | registro.revisao)
        exige_comprovante = exige_comprovante or desvios.exige_comprovante(item=destino)
        if registro.tipo_valor == "nao_aplicavel" and "tipo_valor" not in alteracoes:
            registro.revisao["tipo_valor"] = ""

    if acao == "dispensar":
        alvo.item.aplicabilidade_revisada = False
        alvo.item.save(update_fields=["aplicabilidade_revisada"])
        registro.revisao.update({"quantidade": "", "tipo_valor": "nao se aplica", "justificativa": motivo})
        registro.aprovado = False
    if acao == "arquivar":
        registro.arquivado = True
        registro.aprovado = False
    if acao == "selecionar":
        for candidato in alvo.candidatos:
            if candidato.id == registro.id:
                continue
            descartado = por_id[candidato.id]
            estado_descartado = estado(descartado)
            descartado.arquivado, descartado.aprovado = True, False
            historico.append(decisao(lote, descartado, "arquivar", f"Registro {registro.id} mantido. {motivo}", estado_descartado))
    if acao == "confirmar" and alvo.codigo != "R07":
        confirmacoes = set(registro.revisao.get("confirmacoes", []))
        registro.revisao["confirmacoes"] = sorted(confirmacoes | {alvo.codigo})
    exige_nesta_acao = exige_comprovante and acao in {"confirmar", "corrigir", "informar", "aprovar"}
    if exige_nesta_acao and not arquivo and not comprovante_valido(registro):
        raise ErroPlanilha(MENSAGEM_ANEXAR)
    if registro.comprovante_atual_id and not comprovante_valido(registro):
        registro.comprovante_atual = None
    if arquivo:
        if exige_comprovante or alvo.codigo == "R07":
            registro.revisao["tipo_valor"] = medidas_informadas(registro)
        registro.revisao["evidencia"] = texto(alteracoes.get("evidencia")) or arquivo.nome
        registro.comprovante_atual = armazenar_comprovante(lote, registro, arquivo)
        registro.aprovado = False
    if acao == "aprovar":
        registro.aprovado = True
        aprovados.add(registro.id)

    historico.append(decisao(lote, registro, acao, motivo, anterior))
    achados = analisar(inventario, lote, registros, historico, aprovados)
    if acao in {"confirmar", "corrigir", "informar"} and any(
        a.codigo == "R07" and a.gravidade == Achado.Gravidade.REVISAO and a.registro_id == registro.id for a in achados
    ):
        if arquivo:
            raise ErroPlanilha("Confira a competência, a unidade e os demais dados do comprovante do valor.")
        raise ErroPlanilha(MENSAGEM_ANEXAR)
    return registro
