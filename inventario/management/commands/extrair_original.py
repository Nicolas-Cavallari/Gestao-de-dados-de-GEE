from pathlib import Path
from uuid import UUID

from django.core.management.base import BaseCommand, CommandError

from inventario.models import Lote


class Command(BaseCommand):
    help = "Recupera no terminal da instalação o arquivo original de um lote."

    def add_arguments(self, parser):
        parser.add_argument("lote", type=UUID)
        parser.add_argument("--destino", type=Path, required=True)

    def handle(self, *args, **options):
        try:
            lote = Lote.objects.get(id=options["lote"])
        except Lote.DoesNotExist as erro:
            raise CommandError("Lote inexistente.") from erro
        destino = options["destino"]
        if destino.suffix.lower() != Path(lote.nome).suffix.lower():
            raise CommandError("Use a extensão do arquivo original no destino.")
        try:
            with destino.open("xb") as arquivo:
                arquivo.write(lote.original)
        except OSError as erro:
            raise CommandError(str(erro)) from erro
        self.stdout.write(f"Original gravado. SHA-256 {lote.sha256}")
