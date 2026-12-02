from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from inventario.demo import vale_sul
from inventario.middleware import LIMITE_ARQUIVO
from inventario.models import Usuario
from inventario.planilhas import Arquivo, ErroPlanilha
from inventario.servicos import configurar, importar_coleta


class Command(BaseCommand):
    help = "Cria a matriz fictícia da Vale Sul e, opcionalmente, importa o kit informado."

    def add_arguments(self, parser):
        parser.add_argument("--admin", required=True)
        parser.add_argument("--arquivo", type=Path)

    def handle(self, *args, **options):
        try:
            usuario = Usuario.objects.get(
                username=options["admin"].strip().casefold(), empresa__codigo="vale-sul",
                perfil=Usuario.Perfil.ADMIN, is_active=True,
            )
        except Usuario.DoesNotExist as erro:
            raise CommandError("Crie antes um administrador ativo na empresa de código vale-sul.") from erro
        try:
            inventario = usuario.empresa.inventarios.filter(nome="Inventário 2026", demonstracao=True).first()
            if not inventario:
                inventario = configurar(vale_sul(), usuario, demonstracao=True).inventario
            if caminho := options["arquivo"]:
                with caminho.open("rb") as arquivo:
                    entrada = Arquivo.recebido(caminho.name, arquivo.read(LIMITE_ARQUIVO + 1))
                importar_coleta(entrada, inventario.id, usuario)
        except (OSError, ErroPlanilha) as erro:
            raise CommandError(str(erro)) from erro
        self.stdout.write(self.style.SUCCESS(f"Demonstração disponível em /inventarios/{inventario.id}/"))
