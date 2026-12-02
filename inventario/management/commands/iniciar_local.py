import sys

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.utils.text import slugify

from inventario.models import Empresa, Usuario


class Command(BaseCommand):
    help = "Prepara o banco e inicia o servidor de desenvolvimento no localhost."

    def add_arguments(self, parser):
        parser.add_argument("--criar-admin", action="store_true")

    def handle(self, *args, **options):
        if not settings.DEBUG or "localhost" not in settings.ALLOWED_HOSTS:
            raise CommandError("Para rodar localmente, use DJANGO_DEBUG=1 e inclua localhost em DJANGO_ALLOWED_HOSTS no .env.")
        call_command("migrate", interactive=False, verbosity=0)
        if options["criar_admin"] or not Usuario.objects.filter(
            perfil=Usuario.Perfil.ADMIN, is_active=True,
        ).exists():
            self.criar_admin()
        if not options["criar_admin"]:
            self.stdout.write("Abra http://localhost:8000 no navegador.", ending="\n\n")
            call_command("runserver", "127.0.0.1:8000", use_reloader=False)

    def criar_admin(self):
        if not sys.stdin.isatty():
            raise CommandError("Abra um terminal interativo e rode python3 iniciar.py --criar-admin para criar o administrador.")
        self.stdout.write("Configuração do administrador")
        empresas = list(Empresa.objects.order_by("nome"))
        if not empresas:
            nome = input("Nome da empresa [Minha empresa] ").strip() or "Minha empresa"
            codigo = slugify(nome)[:60].rstrip("-") or "local"
            call_command("criar_empresa", codigo=codigo, nome=nome)
        elif len(empresas) == 1:
            codigo = empresas[0].codigo
            self.stdout.write(f"Empresa selecionada — {empresas[0].nome}")
        else:
            for empresa in empresas:
                self.stdout.write(f"{empresa.codigo} — {empresa.nome}")
            codigo = input("Código da empresa ").strip()
        usuario = input("Usuário do administrador ").strip()
        call_command("criar_usuario", empresa=codigo, usuario=usuario, perfil=Usuario.Perfil.ADMIN)
