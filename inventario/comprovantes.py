import json
import re
from dataclasses import dataclass
from hashlib import sha256
from pathlib import PurePosixPath

from django.db.models import Q

from .leitura import competencia
from .middleware import LIMITE_ARQUIVO
from .models import Achado
from .normalizacao import chave, quantidade, representar, texto, unidade
from .planilhas import ErroPlanilha


EXTENSOES = (".pdf", ".png", ".jpg", ".jpeg")
TRATAMENTO_COMPROVADO = "Comprovante anexado"
CAMPOS_ATIVIDADE = ("unidade", "fonte", "ativo", "periodo", "quantidade", "medida")
MENSAGEM_ANEXAR = "Anexe a nota fiscal, o extrato, a conta de luz ou outro comprovante do valor."


@dataclass(frozen=True)
class Documento:
    nome: str
    conteudo: bytes
    sha256: str


def ler_documento(arquivo):
    nome = PurePosixPath(arquivo.name.replace("\\", "/")).name
    nome = "".join(c for c in nome if c.isprintable())
    extensao = PurePosixPath(nome).suffix.lower()
    if not arquivo.size or arquivo.size > LIMITE_ARQUIVO:
        raise ErroPlanilha("Anexe um comprovante de até 4 MiB.")
    conteudo = arquivo.read(LIMITE_ARQUIVO + 1)
    if len(conteudo) != arquivo.size:
        raise ErroPlanilha("O comprovante ficou incompleto no envio.")
    pdf = re.match(rb"%PDF-[12]\.\d[\r\n]", conteudo) and conteudo.rstrip().endswith(b"%%EOF")
    png = conteudo.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR") and conteudo.endswith(
        b"\x00\x00\x00\x00IEND\xaeB\x60\x82"
    )
    jpeg = conteudo.startswith(b"\xff\xd8\xff") and conteudo.endswith(b"\xff\xd9")
    valido = {".pdf": pdf, ".png": png, ".jpg": jpeg, ".jpeg": jpeg}.get(extensao)
    if not valido:
        raise ErroPlanilha("O comprovante precisa ser um arquivo PDF, PNG ou JPEG válido.")
    nome = nome[:-len(extensao)][:180 - len(extensao)] + extensao
    return Documento(nome, conteudo, sha256(conteudo).hexdigest())


def identidade(registro):
    dados = registro.campos["dados"] | registro.revisao
    periodo = competencia(dados["periodo"]) if "periodo" in registro.revisao else registro.periodo
    valor = quantidade(dados.get("quantidade"))
    valores = {
        **{campo: chave(dados.get(campo)) for campo in ("unidade", "fonte", "ativo")},
        "periodo": periodo.isoformat() if periodo else "",
        "quantidade": representar(valor) if valor is not None else texto(dados.get("quantidade")),
        "medida": unidade(dados.get("medida")),
    }
    return sha256(json.dumps(valores, sort_keys=True).encode()).hexdigest()


def comprovante_valido(registro):
    return bool(
        registro.comprovante_atual_id and registro.comprovante_atual.registro_id == registro.id
        and registro.comprovante_atual.identidade == identidade(registro)
    )


@dataclass
class Desvios:
    registros: set
    itens: set

    def exige_comprovante(self, registro=None, item=None):
        return bool(
            registro and (registro.pk in self.registros or registro.item_id in self.itens)
            or item and item.pk in self.itens
        )


def desvios_conhecidos(inventario):
    ocorrencias = inventario.achados.filter(codigo="R07").filter(
        Q(gravidade=Achado.Gravidade.REVISAO) | Q(tratamento=TRATAMENTO_COMPROVADO)
    ).values_list("registro_id", "item_id")
    registros, itens = set(), set()
    for registro, item in ocorrencias.iterator():
        if registro:
            registros.add(registro)
        if item:
            itens.add(item)
    return Desvios(registros, itens)
