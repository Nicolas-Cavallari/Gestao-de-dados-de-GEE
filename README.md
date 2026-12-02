# Ecorganiza

O Ecorganiza é um portal para organizar e conferir dados de atividade usados em inventários de gases de efeito estufa (GEE). Ele recebe as planilhas que a empresa já usa, aponta inconsistências e exporta os registros em Excel para auditoria.

Esse projeto foi feito para a 3ª edição do Hackathon da Ecovalor e ESGnow, pelo Theo Keller Paiva, Nicolas Cavallari da Silva, Maria Luiza Altenhofen Loth, Gabriel Fernandes Pitta, Sara Amabili Castilhos e Taisson Miranda Silva Sehn.

O sistema foi programado e implementado pelo Theo Keller Paiva e Gabriel Fernandes Pitta.

## Como iniciar no Windows

1. Instale o **Python 3.12 ou superior**. [Baixar Python para Windows](https://www.python.org/downloads/windows/)
2. Abra o **PowerShell** na pasta do projeto, onde está o arquivo `iniciar.py`, e rode o comando abaixo.

   ```powershell
   py -3 iniciar.py
   ```

3. Siga as instruções do terminal se for preciso criar a primeira conta de administrador. Quando o servidor iniciar, abra [localhost:8000](http://localhost:8000) e entre com essa conta.

O inicializador prepara o ambiente virtual, carrega as dependências e configura o banco local. A primeira instalação precisa de internet para baixar as dependências. Para fechar o portal, pressione **Ctrl+C** no PowerShell. Para abrir de novo, execute o mesmo comando.

Se o PowerShell tiver o Python disponível pelo comando `python`, você também pode executar `python iniciar.py`.

## Como usar

1. **Importe a planilha original.** Abra **Importações → Dados de atividade** e envie um arquivo `.xlsx` ou `.csv` de até 4 MiB e 5.000 registros. O portal reconhece variações de cabeçalhos, aceita lançamentos sem ID e cria um inventário a partir dos dados encontrados. Para indicar colunas ambíguas, use **Ajustar leitura**.
2. **Confira as pendências.** Use o painel para filtrar os registros. A validação aponta duplicidades, unidades incompatíveis e valores fora do padrão. A **Matriz de coleta planejada** é opcional e permite acompanhar faltas e prazos.
3. **Revise no portal.** Em **Pendências → Revisar ocorrência**, corrija valores ou datas, escolha o registro correto de uma duplicidade ou complete informações faltantes. Para confirmar ou corrigir um desvio da série, anexe um comprovante em **PDF, PNG ou JPEG de até 4 MiB**. O sistema guarda o original, a justificativa e o histórico.
4. **Exporte em Excel.** Em **Visão geral**, use **Exportar planilha** para obter o inventário, as ocorrências e o histórico, ou **Baixar dados aprovados** para obter os registros já conferidos.

## Contas de acesso

- **Colaborador.** O administrador cria a conta em **Usuários → Cadastrar colaborador**. O colaborador consulta os dados e faz exportações pela conta da própria empresa.
- **Administrador.** Pode importar planilhas, revisar ocorrências e baixar comprovantes da própria empresa. Para criar outro administrador, use `py -3 iniciar.py --criar-admin`.

<details>
<summary>Testar com o kit Vale Sul</summary>

Use um administrador da empresa de código `vale-sul`. Em uma instalação nova, informar **Vale Sul** como nome da empresa gera esse código. Com o portal rodando, abra outro PowerShell na pasta do projeto e troque `SEU_USUARIO` pelo nome de login do administrador.

```powershell
.\.venv\Scripts\python.exe manage.py preparar_demo --admin SEU_USUARIO
```

No inventário criado, abra **Importações → Dados de atividade** e selecione a planilha original do kit. Com a matriz da demonstração, o resultado esperado é **110 itens verificados e 10 pendências**. [Guia do Desafio 1](docs/Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md)

</details>

<details>
<summary>Comandos de administração e testes</summary>

Execute após a primeira inicialização. Troque `SEU_USUARIO` pelo login da conta.

```powershell
.\.venv\Scripts\python.exe manage.py changepassword SEU_USUARIO
.\.venv\Scripts\python.exe manage.py bloquear_usuario SEU_USUARIO
.\.venv\Scripts\python.exe manage.py test
```

Para testar também com o kit original, indique o caminho do arquivo antes de executar os testes.

```powershell
$env:ECO_KIT_TEST_FILE = "$env:USERPROFILE\Downloads\Kit Desafio 1 — Dados recebidos Vale Sul (fictícia).xlsx"
.\.venv\Scripts\python.exe manage.py test
```

</details>

## Dados locais e implantação

O portal usa Django e SQLite. Por padrão, o banco local fica em `var/ecorganiza.sqlite3` e a chave da aplicação fica no `.env`. Ambos são ignorados pelo Git. Para implantar o portal em uma rede interna, configure HTTPS, `DJANGO_DEBUG=0`, os domínios permitidos e um diretório privado para o banco. [Checklist de implantação do Django](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/)

## Linux e macOS

Na pasta do projeto, execute `python3 iniciar.py` e abra [localhost:8000](http://localhost:8000). Para criar outro administrador, use `python3 iniciar.py --criar-admin`. Nos comandos do `manage.py`, use `./.venv/bin/python` no lugar do executável do Windows.
