# Ecorganiza

Portal de gestão de dados de gases de efeito estufa (GEE). Um administrador importa planilhas de atividade. O portal preserva os originais, padroniza unidades, confere a matriz esperada e mantém o diagnóstico com as etapas de revisão. Colaboradores da mesma empresa consultam os dados e baixam o Excel de auditoria.

A aplicação roda com Python, Django, SQLite e openpyxl. O processamento é local e determinístico. Depois de instaladas as dependências, o portal funciona sem conexão com serviços de IA.

## Rodar no localhost

Com Python 3.12 ou superior, execute na raiz do repositório.

```bash
python3 iniciar.py
```

Abra [localhost:8000](http://localhost:8000). Na primeira execução, o comando prepara o ambiente, instala as dependências e configura o banco. Se ainda não houver um administrador ativo, o terminal pede o usuário e a senha. A primeira instalação precisa de acesso ao PyPI para baixar as dependências.

No Windows, execute `py -3 iniciar.py`. Nas próximas execuções, use o mesmo comando e entre com a conta que já criou.

### Criar colaboradores

Entre como administrador e abra **Usuários → Cadastrar colaborador**. Preencha nome, usuário e senha. O colaborador entra pelo mesmo endereço com a conta que você criou. O portal vincula a conta à empresa do administrador.

Para criar outro administrador, execute `python3 iniciar.py --criar-admin` no terminal. No Windows, use `py -3 iniciar.py --criar-admin`.

Para redefinir uma senha ou bloquear uma conta, use `.venv/bin/python manage.py changepassword SEU_USUARIO` ou `.venv/bin/python manage.py bloquear_usuario SEU_USUARIO`.

### Demonstração opcional com o kit

Para usar a matriz fictícia, a conta de administração deve pertencer à empresa de código `vale-sul`. Em uma instalação nova, informar **Vale Sul** como nome da empresa no primeiro início gera esse código. Se já houver outra empresa, os comandos `manage.py criar_empresa` e `manage.py criar_usuario` permitem cadastrar a empresa de demonstração e seu administrador.

Depois de rodar o inicializador, execute o comando abaixo em outro terminal. Troque `gestao.vale` pelo usuário que você criou e ajuste o caminho da planilha, se necessário.

```bash
.venv/bin/python manage.py preparar_demo --admin gestao.vale \
  --arquivo "$HOME/Downloads/Kit Desafio 1 — Dados recebidos Vale Sul (fictícia).xlsx"
```

Para enviar o kit pela interface, execute o comando sem `--arquivo` e abra **Importações → Dados de atividade**. No Windows, o Python do ambiente fica em `.venv\Scripts\python.exe`.

Usando as premissas didáticas do desafio e o período de janeiro a outubro de 2026, o resultado é **120 linhas recebidas, 120 itens esperados, 110 verificados e 10 pendências**. As duas conversões ficam registradas e aguardam comprovação. O motor identifica 18 envios mensais atrasados e mantém os 4.790 kWh de Igrejinha sob revisão. Para registrar que esse valor foi estimado, importe a informação a partir do relato do remetente na planilha de revisão. A planilha do kit tem a observação desse registro em branco.

O modo didático indica a premissa D9 do desafio. Em inventários criados pelo portal, a referência do documento é exigida de acordo com a configuração da fonte. [Guia do Desafio 1](docs/Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md)

## Operação e auditoria

1. **Importe a planilha original.** Entre como administrador e abra **Importações → Dados de atividade**. Use o arquivo `.xlsx` ou `.csv` da empresa. O portal procura cabeçalhos em posições diferentes, reconhece sinônimos e encontra tabelas com meses ou atividades nas colunas. Cada lançamento recebe uma chave interna e mantém a referência do arquivo, aba, linha e coluna. IDs fornecidos são opcionais.
2. **Confira o que precisa de contexto.** O relatório mantém os lançamentos ambíguos para revisão. Em **Ajustar leitura**, indique o cabeçalho, as colunas ou valores comuns ao arquivo, como a unidade operacional ou o ano, e envie a mesma planilha. O detalhe de um lançamento mantém as células como recebidas. São aceitos até 4 MiB e 5.000 registros extraídos por arquivo.
3. **Consulte.** Filtre o painel por unidade, fonte, período, situação, departamento, remetente e evidência. A matriz observada é gerada pelas combinações encontradas nos arquivos. Para acompanhar faltas e prazos, use a **Matriz de coleta planejada** opcional e defina as combinações esperadas por empresa.
4. **Revise.** Baixe o modelo de revisão da versão atual. Copie a chave **Registro**, escolha a ação e preencha a justificativa. Use **Documentar** para complementar evidências, **Confirmar** para justificar um alerta de contexto, **Selecionar** para resolver uma duplicidade, **Arquivar** para retirar uma linha incorreta e **Aprovar** após a conferência. Para corrigir quantidade, mês, unidade ou fonte, envie a linha correta em uma planilha de coleta e resolva a versão anterior na revisão.
5. **Exporte.** Em **Visão geral**, use **Exportar planilha** para baixar o inventário completo ou **Baixar dados aprovados** para compartilhar somente os registros conferidos. O arquivo completo inclui **Resumo**, **Dados organizados**, **Inconsistências**, **Completude**, **Dados aprovados**, **Parâmetros**, **Dados originais** e **Histórico**.

O motor aplica regras identificadas por código para dados faltantes, datas, duplicidade, campos inválidos, compatibilidade de unidades, desvios, documentação, recarga, remetentes e outros conflitos de preenchimento. Valores suspeitos são mantidos para conferência. O nível de evidência A–E acompanha o processo de validação como informação própria. O portal prepara dados de atividade e escopos preliminares para a equipe de inventário aplicar a metodologia e os fatores adequados.

Uma digitação plausível pode exigir comparação com o comprovante. Guarde a fatura, a ordem de serviço ou o registro no arquivo da empresa. Informe a referência na planilha para que o administrador possa atestar a conferência do documento. Para recargas positivas, informe a ordem de serviço, o equipamento, o gás e os kg recuperados. A massa de recarga fica registrada como dado de atividade.

## Código e armazenamento

| Local | Responsabilidade |
| --- | --- |
| `ecorganiza/` | Configuração Django, rotas e ponto de entrada WSGI. |
| `inventario/planilhas.py` e `inventario/configuracao.py` | Leitura de Excel, validação de estrutura e definição da matriz. |
| `inventario/normalizacao.py` e `inventario/validacao.py` | Unidades, datas, quantidades e regras do desafio. |
| `inventario/models.py` e `inventario/servicos.py` | Modelo de dados, processamento transacional e trilha de auditoria. |
| `inventario/views.py` e `inventario/exportacao.py` | Portal, filtros, permissões e arquivos de auditoria. |

O SQLite usa `var/ecorganiza.sqlite3` por padrão. O arquivo enviado fica armazenado em bytes, com SHA-256, data, autor e versão. O relatório usa células de texto para preservar fórmulas recebidas como evidência, sem executá-las. Reenvios byte a byte são reconhecidos dentro do inventário. Novas versões preservam os lançamentos anteriores e as decisões de revisão. O `.env`, o banco e as dependências locais são ignorados pelo Git.

Para recuperar a cópia exata em um ambiente controlado, o operador da instalação pode executar `python manage.py extrair_original <chave-do-lote> --destino original.xlsx`. A chave do lote aparece na aba **Histórico** da exportação.

## Implantação interna

O servidor local acima é para desenvolvimento. Para uso com dados reais, configure `DJANGO_DEBUG=0`, um `DJANGO_SECRET_KEY` próprio do ambiente, o domínio interno em `DJANGO_ALLOWED_HOSTS` e `DJANGO_DB_PATH` em um diretório privado. Restrinja a conta do processo aos arquivos de que ela precisa.

Os comandos abaixo assumem o ambiente virtual ativo. No Linux ou macOS, execute `source .venv/bin/activate`. No Windows, use `.venv\Scripts\Activate.ps1`.

```bash
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py check --deploy
waitress-serve --listen=127.0.0.1:8000 \
  --trusted-proxy=127.0.0.1 \
  --trusted-proxy-headers="x-forwarded-proto x-forwarded-for" \
  --max-request-body-size=4259840 ecorganiza.wsgi:application
```

Configure o proxy HTTPS na mesma máquina para preservar o `Host`, definir `X-Forwarded-Proto` como `https` e sobrescrever `X-Forwarded-For` com o endereço que ele verificou. Sirva `/static/` a partir de `staticfiles/`. Use backups protegidos e criptografia de volume para os arquivos armazenados. Mantenha as dependências atualizadas e revise o ambiente antes de publicar o serviço. [Checklist de implantação do Django](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/)

O portal verifica empresa e perfil no servidor, protege ações com CSRF, limita tentativas de login e aplica cookies seguros e HSTS em produção. Impõe limites ao upload e à expansão do arquivo e mantém os originais fora de rotas públicas. A aplicação registra trilha de dados. A avaliação de segurança do ambiente depende da configuração e da operação da infraestrutura. [Segurança no Django](https://docs.djangoproject.com/en/5.2/topics/security/), [OWASP File Upload](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)

## Verificações

```bash
.venv/bin/python manage.py test
ECO_KIT_TEST_FILE="$HOME/Downloads/Kit Desafio 1 — Dados recebidos Vale Sul (fictícia).xlsx" .venv/bin/python manage.py test
```

O segundo comando usa a planilha fornecida para conferir o gabarito da demonstração. A suíte também cobre importação, revisão, exportação, autenticação, isolamento entre empresas e permissões de upload.
