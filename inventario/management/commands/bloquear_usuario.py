from django.core.management.base import BaseCommand, CommandError
from django.db.models import F

from inventario.models import Usuario


class Command(BaseCommand):
    help = "Bloqueia o acesso de um usuário. Aceita --reativar para restabelecê-lo."

    def add_arguments(self, parser):
        parser.add_argument("usuario")
        parser.add_argument("--reativar", action="store_true")

    def handle(self, *args, **options):
        try:
            usuario = Usuario.objects.get(username=options["usuario"].strip().casefold())
        except Usuario.DoesNotExist as erro:
            raise CommandError("Usuário inexistente.") from erro
        ativo = options["reativar"]
        alteracoes = {"is_active": ativo}
        if not ativo:
            alteracoes["versao_sessao"] = F("versao_sessao") + 1
        Usuario.objects.filter(pk=usuario.pk).update(**alteracoes)
        self.stdout.write(self.style.SUCCESS(f"Acesso de {usuario.username} {'reativado' if ativo else 'bloqueado'}."))
