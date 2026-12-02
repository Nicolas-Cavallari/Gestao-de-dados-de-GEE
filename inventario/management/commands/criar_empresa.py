from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_slug
from django.core.exceptions import ValidationError

from inventario.models import Empresa


class Command(BaseCommand):
    help = "Cria uma empresa isolada para seus inventários e usuários."

    def add_arguments(self, parser):
        parser.add_argument("--codigo", required=True)
        parser.add_argument("--nome", required=True)

    def handle(self, *args, **options):
        codigo, nome = options["codigo"].strip().lower(), options["nome"].strip()
        try:
            validate_slug(codigo)
        except ValidationError as erro:
            raise CommandError("Use letras, números e hífens para o código da empresa.") from erro
        if len(codigo) > 60 or not nome or len(nome) > 160:
            raise CommandError("Informe um código com até 60 caracteres e um nome com até 160.")
        empresa, criada = Empresa.objects.get_or_create(codigo=codigo, defaults={"nome": nome})
        if not criada and nome != empresa.nome:
            raise CommandError("O código já pertence a outra empresa.")
        self.stdout.write(self.style.SUCCESS(f"Empresa disponível: {empresa.nome} ({empresa.codigo})."))
