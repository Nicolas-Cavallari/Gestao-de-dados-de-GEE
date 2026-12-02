from getpass import getpass

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from inventario.forms import nome_login
from inventario.models import Empresa, Usuario


class Command(BaseCommand):
    help = "Provisiona um colaborador ou administrador vinculado a uma empresa."

    def add_arguments(self, parser):
        parser.add_argument("--empresa", required=True)
        parser.add_argument("--usuario", required=True)
        parser.add_argument("--nome", default="")
        parser.add_argument("--perfil", choices=Usuario.Perfil.values, default=Usuario.Perfil.COLABORADOR)

    def handle(self, *args, **options):
        try:
            empresa = Empresa.objects.get(codigo=options["empresa"])
        except Empresa.DoesNotExist as erro:
            raise CommandError("Empresa inexistente. Use criar_empresa primeiro.") from erro
        if len(options["usuario"].strip()) > 150:
            raise CommandError("Use um identificador de usuário com até 150 caracteres.")
        usuario = Usuario(
            empresa=empresa, username=nome_login(options["usuario"]),
            first_name=options["nome"].strip(), perfil=options["perfil"],
        )
        try:
            usuario.full_clean(exclude=["password"])
        except ValidationError as erro:
            raise CommandError(" ".join(erro.messages)) from erro
        senha = getpass("Senha: ")
        if len(senha) > 128:
            raise CommandError("Use uma senha com até 128 caracteres.")
        if senha != getpass("Confirme a senha: "):
            raise CommandError("As senhas digitadas divergem.")
        try:
            validate_password(senha, usuario)
        except ValidationError as erro:
            raise CommandError(" ".join(erro.messages)) from erro
        usuario.set_password(senha)
        try:
            with transaction.atomic():
                usuario.save(force_insert=True)
        except IntegrityError as erro:
            raise CommandError("Já existe um usuário com esse identificador.") from erro
        self.stdout.write(self.style.SUCCESS(f"Usuário {usuario.username} criado para {empresa.nome} ({usuario.get_perfil_display()})."))
