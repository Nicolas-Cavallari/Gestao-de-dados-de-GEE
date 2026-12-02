#!/usr/bin/env python3
import argparse
import os
import subprocess
import sys
import venv
from pathlib import Path
from secrets import token_urlsafe


RAIZ = Path(__file__).resolve().parent


def preparar_env():
    destino = RAIZ / ".env"
    if destino.exists():
        return
    exemplo = (RAIZ / ".env.example").read_text(encoding="utf-8")
    try:
        with destino.open("x", encoding="utf-8") as arquivo:
            arquivo.write(exemplo.replace("DJANGO_SECRET_KEY=", "DJANGO_SECRET_KEY=" + token_urlsafe(64), 1))
    except FileExistsError:
        return


def main():
    parser = argparse.ArgumentParser(description="Prepara e inicia o Ecorganiza no localhost.")
    parser.add_argument("--criar-admin", action="store_true", help="Cria um administrador pelo terminal.")
    opcoes = parser.parse_args()
    if sys.version_info < (3, 12):
        parser.error("Use Python 3.12 ou superior.")
    os.umask(0o077)
    ambiente = RAIZ / ".venv"
    interpretador = ambiente / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    try:
        if not interpretador.is_file():
            venv.create(ambiente, with_pip=True)
        subprocess.run(
            [interpretador, "-m", "pip", "--disable-pip-version-check", "install", "-q", "-r", RAIZ / "requirements.txt"],
            cwd=RAIZ, check=True,
        )
        preparar_env()
        comando = [interpretador, "manage.py", "iniciar_local"]
        if opcoes.criar_admin:
            comando.append("--criar-admin")
        return subprocess.run(comando, cwd=RAIZ).returncode
    except subprocess.CalledProcessError:
        parser.exit(1, "Falha ao preparar as dependências. Confira se o Python tem suporte a venv e se o PyPI está acessível.\n")
    except KeyboardInterrupt:
        return 130
    except OSError as erro:
        parser.exit(1, f"Falha ao preparar o ambiente. {erro}\n")


if __name__ == "__main__":
    sys.exit(main())
