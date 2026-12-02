# Mapa do Projeto — Desafio 1 "Dado certo na primeira vez"

> Hackathon Ecovalor | ESG Now 2026 · Cliente fictício: **Vale Sul Calçados** · Documento de trabalho da equipe
>
> Base: [Guia do desafio](../Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md), slides do Kit 1 e planilha *Dados recebidos Vale Sul*.

## Arquivos deste mapa

| Arquivo | Para que serve | Quem mais usa |
|---|---|---|
| **00_MAPA_GERAL.md** (este) | Visão geral: o que entregamos, o que o sistema tem, escopo, divisão de tarefas, demo, pitch, decisões | Todos |
| [01_SISTEMA_E_DADOS.md](01_SISTEMA_E_DADOS.md) | Telas, modelo de dados, configuração por empresa, importar/exportar planilha, regras de validação, portão do cálculo | Informática (+ Meio Ambiente nas regras) |
| [02_DIAGNOSTICO_PLANILHA.md](02_DIAGNOSTICO_PLANILHA.md) | Tudo o que a planilha do kit tem de errado/estranho e **o que o sistema deve apontar ao importá-la** (gabarito do protótipo) | Todos |
| [03_PESQUISAS_PENDENTES.md](03_PESQUISAS_PENDENTES.md) | O que ainda precisamos pesquisar/confirmar antes de afirmar no pitch ou usar no cálculo | Meio Ambiente (+ Informática) |

---

## 1. A situação em uma tela

| Item | O que sabemos |
|---|---|
| Cliente | Vale Sul Calçados (fictícia), calçados femininos, R$ 450 mi/ano, 3 fábricas: Taquara (matriz), Parobé, Igrejinha |
| Inventário | Ano-base 2026, entrega **março/2027**, exigido por uma grande marca compradora |
| Fontes no kit | Energia elétrica, diesel da frota própria, GLP da caldeira, recarga de gás refrigerante R-410A |
| Momento do caso | Dezembro/2026: chegaram dados de jan–out, **ninguém conferiu nada** |
| Planilha | 120 linhas = 3 × 10 × 4 esperadas, **mas** 1 duplicada e 1 faltando (119 combinações únicas) — ver [02](02_DIAGNOSTICO_PLANILHA.md) |
| Contatos | Marta (Financeiro, Taquara), Carla (Qualidade, Parobé), Jorge → Ana (Manutenção, Igrejinha), Roberto (diretor industrial) |
| Entrega | Pitch com **exatamente 8 slides, na ordem** + ferramenta funcionando (demo ou prints) feita com **software gratuito** |
| Papéis no time | **Meio Ambiente** define o que é dado confiável (unidades, faixas, evidências, o que pode variar). **Informática** constrói a ferramenta. |
| Restrição do kit | Tudo precisa ser viável na vida real, **sem onerar o cliente nem a operação** |

---

## 2. O que nós vamos proporcionar

**Frase-guia:** *"O dado é conferido no mês em que nasce, não em janeiro do ano seguinte."*

### Para o cliente (Vale Sul)
- Cada responsável recebe um formulário/planilha **só com o que se aplica à unidade dele** (nada de campos inúteis).
- Sabe exatamente **o que falta, de qual mês e até quando**.
- Dúvidas chegam **enquanto a conta, a nota e a pessoa ainda estão disponíveis**.
- Não precisa calcular nada: informa consumo e anexa comprovante.
- Troca de responsável (ex.: Jorge → Ana) não quebra o processo.

### Para a ESG Now
- Um painel único com pendências por unidade × mês × fonte, em vez de e-mail + WhatsApp + planilhas soltas.
- Erros pegos na entrada: unidade trocada, duplicidade, texto no lugar de número, mês faltando.
- Trilha de auditoria: valor original, conversão aplicada, quem enviou, quem aprovou, por quê.
- **O cálculo do inventário só é liberado quando os dados estão completos e revisados** (o "portão do cálculo", seção 4).
- Configurável por cliente: o próximo cliente com 1 escritório ou 40 lojas usa a mesma ferramenta, só muda a configuração.

### Números do próprio kit para o slide 7 (ganhos)
Calculados a partir da coluna "Recebido em" (detalhes em [02 §3](02_DIAGNOSTICO_PLANILHA.md#3-achados-adicionais-que-o-guia-não-lista)):
- Taquara manda em **lotes trimestrais**: o dado de julho chegou **102 dias** depois do fim do mês; o de janeiro, 74 dias.
- Com prazo "até o dia 10 do mês seguinte", **9 de 10 meses de Taquara e 8 de 10 de Igrejinha** chegaram atrasados; Parobé só 1.
- O diesel de setembro de Taquara falta desde 10/11 e **ninguém percebeu** — o sistema acusa no mesmo dia.
- A energia de agosto de Igrejinha (4.790 kWh, −90% da mediana) chegou em 16/09; com validação na entrada, a segunda via da conta seria pedida **em setembro**, não em janeiro.

---

## 3. O que o sistema vai ter

Nome provisório do guia: **EcoCheck — Central de Dados Ambientais** (a equipe decide o nome).

| # | Módulo | O que faz | No protótipo? |
|---|---|---|---|
| 1 | **Configuração do cliente** | Empresa, inventário, unidades, fontes aplicáveis por unidade, ativos, pessoas e papéis (com vigência). Importável/exportável. | Essencial |
| 2 | **Matriz de dados esperados** | Gerada automaticamente da configuração: o que deve chegar, de quem, em qual unidade de medida, com qual evidência | Essencial |
| 3 | **Entrada de dados** | Formulário dinâmico por fonte **e** importação de planilha | Essencial (import) / simples (form) |
| 4 | **Normalização** | Padroniza grafia e converte unidades exatas (MWh→kWh, m³→L), **guardando o original** | Essencial |
| 5 | **Motor de validação** | Regras R01–R16 ([01 §6](01_SISTEMA_E_DADOS.md#6-regras-de-validação)) | Essencial (as principais) |
| 6 | **Painel de pendências** | Grade unidade × mês × fonte com cores por status + lista de pendências + filtros | Essencial |
| 7 | **Detalhe do registro** | Original × normalizado, evidência, alertas, histórico, ações (aprovar, questionar, corrigir, rejeitar) | Essencial |
| 8 | **Portão do cálculo + Inventário** | Checklist do que trava o cálculo; quando liberado, calcula e mostra por escopo/unidade/fonte/mês | Essencial |
| 9 | **Exportações** | Modelo de coleta por cliente, dados validados, pendências por responsável, cálculo, configuração | Essencial (modelo + validados) |
| 10 | Gráfico por série | Linha mês a mês de uma unidade+fonte (a dica do kit: "um gráfico de linha mostra o que destoa") | Se der tempo (barato) |
| 11 | Gerador de e-mail | Monta a mensagem de cobrança/esclarecimento a partir das pendências de cada responsável | Se der tempo |
| 12 | Seletor de perfil | "Ver como: Cliente / Analista ESG Now" **no lugar de login** | Se der tempo (barato) |

### Fluxo ponta a ponta

```mermaid
flowchart LR
    A[Configuração<br/>da empresa] --> B[Matriz de<br/>dados esperados]
    B --> C{Entrada}
    C -->|formulário| D[Normalização<br/>guarda original]
    C -->|planilha| D
    D --> E[Validação<br/>automática]
    E -->|sem alerta| F[Verificado]
    E -->|com alerta| G[Com alerta]
    G --> H[Pergunta ao cliente]
    H --> I[Correção /<br/>justificativa]
    I --> E
    F --> J[Revisão do analista]
    G --> J
    J -->|aprova| K[Aprovado]
    J -->|rejeita c/ motivo| L[Rejeitado]
    K --> M{Portão do cálculo}
    M -->|tudo OK| N[Cálculo do inventário]
    M -->|pendências| O[Lista do que falta]
```

---

## 4. O portão do cálculo (a ideia central da equipe)

O inventário **só é calculado e exibido** quando, para o período escolhido, todos os dados esperados estão completos, normalizados, com evidência e revisados. Enquanto isso, a tela de inventário mostra:

```
🔒 Cálculo bloqueado — jan a out/2026 — 10 pendências
   ✗ 1 dado faltando        Taquara · set · Diesel                → cobrar Marta
   ✗ 1 duplicidade          Parobé · mar · Energia (IDs 48 e 49)  → escolher o válido
   ✗ 1 valor não numérico   Parobé · out · GLP "a confirmar"      → aguardando Carla
   ! 1 valor fora do padrão Igrejinha · ago · Energia −90%        → pedir 2ª via
   ! 4 recargas sem OS      R-410A (Parobé set 18 kg, ...)        → pedir ordem de serviço
   ! 2 conversões a conferir MWh→kWh, m³→L                         → anexar fatura/nota
   Progresso: 110 de 120 itens prontos (92%)
```

Quando tudo é resolvido: `🔓 Cálculo liberado — jan a out/2026` → botão **Calcular** → resultado com versão dos dados e dos fatores.

**Nuances que precisam aparecer no pitch:**
1. **Alerta não é bloqueio eterno.** Um valor diferente (18 kg de R-410A, janeiro com férias coletivas) é liberado por **decisão humana com justificativa**. O portão exige "nenhum alerta sem decisão", e não "nenhum valor diferente".
2. **Período de corte.** Novembro e dezembro ainda não chegaram, então o portão funciona sobre um período escolhido. Na demo, mostramos o inventário parcial **jan–out** liberado; o anual só abre com os 12 meses.
3. **Fatores versionados.** O cálculo usa uma tabela de fatores com fonte e versão. Enquanto a pesquisa ([03](03_PESQUISAS_PENDENTES.md)) não confirmar os fatores oficiais, o resultado aparece marcado como **DEMONSTRATIVO**.
4. **Sem número antes do portão.** Recomendação: enquanto bloqueado, mostrar só o progresso e as pendências, nenhum tCO₂e parcial (evita alguém usar número não conferido). Ver decisão D5.

Critérios formais (G1–G7) em [01 §7](01_SISTEMA_E_DADOS.md#7-portão-do-cálculo).

---

## 5. Escopo do protótipo

### Essencial (a demo depende disso)
1. Carregar a configuração da **Vale Sul** e de uma **segunda empresa fictícia diferente**, para provar que nada está fixo no código ([01 §3](01_SISTEMA_E_DADOS.md#3-configuração-por-empresa-o-que-muda-de-um-cliente-para-outro)).
2. **Importar a planilha do kit** (.xlsx) mapeando nomes ("Taquara (matriz)" → Taquara, "jan/2026" → 2026-01).
3. Normalizar unidades guardando o original.
4. Regras principais: falta (R01), duplicidade (R02), texto em número (R03), unidade (R04–R06), desvio do histórico (R07), recarga sem OS (R08), estimativa sem evidência (R09).
5. Painel em grade + lista de pendências.
6. Detalhe do registro com histórico e ações.
7. Portão do cálculo + cálculo (fatores marcados DEMONSTRATIVO até a pesquisa confirmar).
8. Exportar: **modelo de coleta** gerado pela configuração e **dados validados**.
9. Formulário de envio simples (campos mudam conforme a fonte).

### Se der tempo
- Gráfico de linha por série (Chart.js).
- Importar **arquivo de correções** (o cliente responde as pendências numa planilha; o sistema cria nova versão do registro, sem sobrescrever).
- Gerador de e-mail de pendências por responsável.
- Troca de responsável com vigência (Jorge até set, Ana a partir de out).
- Seletor de perfil Cliente/Analista.
- Cadastro de eventos de calendário (férias coletivas) que justificam desvios em lote.

### Fora do protótipo (citar no pitch como "próxima versão")
- Login, permissões, backend e banco de dados reais.
- Integração com WhatsApp/e-mail e extração por IA/OCR de faturas (sempre com confirmação humana).
- Todas as categorias de Escopo 3.
- "% de confiança" sem metodologia explicável.

---

## 6. Stack recomendada

**Recomendação:** aplicação web estática — `index.html` + JavaScript puro, dados no `localStorage`, **SheetJS** para ler/gravar .xlsx, **Chart.js** para gráficos. Tudo gratuito, sem servidor, abre direto no navegador ou no GitHub Pages. Sem login: um seletor "Ver como" simula os perfis.

**Alternativa:** Google Forms + Google Sheets + Apps Script. Mais rápido para o formulário, porém mais difícil de mostrar o portão, o histórico e a troca de empresa, além de depender de conta Google na hora da demo.

Decisão final: D2 na seção 10.

---

## 7. Divisão de trabalho

| Quem | Tarefas | Resultado |
|---|---|---|
| **Meio Ambiente** | Dicionário de dados por fonte (unidade padrão, unidades aceitas, evidência, aceita zero?, frequência) | Tabela que vira o catálogo de fontes do sistema |
| | Faixas de variação por fonte + eventos de calendário (férias, paradas, inverno) | Parâmetros da regra R07 |
| | Classificação preliminar de escopo e método por fonte | Coluna "escopo" do catálogo + texto do slide 4 |
| | Pesquisas do [03](03_PESQUISAS_PENDENTES.md) (fatores, GWP, método de fugitivas, Escopo 2) | Tabela de fatores com fonte e versão |
| | Revisar o [02](02_DIAGNOSTICO_PLANILHA.md) e decidir o tratamento de cada caso | Gabarito validado |
| | Respostas a Marta, Jorge, Carla, Roberto (slide 6) | E-mails finais |
| **Informática** | Estrutura do app, config JSON, importação .xlsx, normalização, regras, painel, detalhe, portão, cálculo, exportação | Protótipo |
| | Testar o protótipo contra o gabarito do [02 §4](02_DIAGNOSTICO_PLANILHA.md#4-saída-esperada-do-validador-gabarito) | Demo sem surpresa |
| | Prints e vídeo curto de backup para o slide 5 | Plano B se a demo ao vivo falhar |
| **Juntos** | Processo em até 10 etapas (slide 3), ganhos (slide 7), uso de IA (slide 8), ensaio | Pitch |

---

## 8. Roteiro da demo (slide 5) — ~3 minutos

1. **Flexibilidade:** abrir a Vale Sul → matriz esperada de 3 unidades × 4 fontes. Trocar para a empresa B → matriz diferente (outra quantidade de unidades, outras fontes, nenhum GLP de caldeira). *"Nada disso está fixo no código."*
2. **Importar** a planilha do kit → resumo: "120 linhas lidas · 119 combinações · 1 duplicada · 1 faltando · 1 texto em campo numérico".
3. **Portão:** 🔒 com a lista de pendências.
4. **Cenário 1 — conversão:** Taquara maio, 63,4 MWh → 63.400 kWh, original guardado, regra registrada; anexa a fatura.
5. **Cenário 2 — duplicidade:** Parobé março, mesmo valor por planilha (06/04) e por e-mail (22/04) → analista escolhe o válido; o outro fica arquivado, não apagado.
6. **Cenário 3 — suspeito sem evidência:** Igrejinha agosto, 4.790 kWh (−90%), "valor que eu lembrava" → nível de evidência E → gera pedido da 2ª via.
7. **Bônus:** Parobé setembro, 18 kg de R-410A → não é rejeitado, pede OS do ar-condicionado da expedição.
8. **Resolver** (importar a planilha de correções preparada) → 🔓 → cálculo jan–out por escopo, unidade e fonte.
9. **Exportar** os dados validados e o modelo de coleta de novembro (já com as 12 linhas esperadas preenchidas pela configuração).

> Dica: prepare antes um `correcoes_demo.xlsx` com as respostas simuladas dos clientes. Isso resolve as pendências num clique e ainda demonstra que a reimportação **gera histórico** em vez de sobrescrever.

---

## 9. Checklist do pitch (8 slides, nesta ordem)

| Slide | Conteúdo | De onde sai | Responsável | Feito |
|---|---|---|---|---|
| 1 | Capa: nome da equipe e da solução | Decisão D1 | | [ ] |
| 2 | Problema de negócio | §1 + números do §2 + [02](02_DIAGNOSTICO_PLANILHA.md) | | [ ] |
| 3 | Processo em até 10 etapas (responsável, prazo, ponto de controle) | Guia §6 + prazos da decisão D3 | | [ ] |
| 4 | Regras de conferência | [01 §6](01_SISTEMA_E_DADOS.md#6-regras-de-validação) (versão resumida) | | [ ] |
| 5 | Ferramenta funcionando | Roteiro do §8 + prints | | [ ] |
| 6 | E-mail ao cliente (começar pelo Roberto) | Guia §7 (rascunhos) | | [ ] |
| 7 | Ganhos esperados | §2 (para o cliente, para a ESG Now, números do kit) | | [ ] |
| 8 | Uso de IA: o que ela fez × o que nós decidimos | Guia §9 + registro do que usamos | | [ ] |

> Para o slide 8, registrem desde já: em que pontos usamos IA (análise da planilha, rascunho de regras, código, este mapa) e quais decisões foram da equipe (faixas, evidências aceitas, portão, prazos, aprovação).

---

## 10. Decisões em aberto (a equipe decide)

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| D1 | Nome da equipe e da solução | — | Escolher cedo (capa, tela do app) |
| D2 | Stack | Web estático × Google Sheets/Apps Script | Web estático (§6) |
| D3 | Prazo mensal de envio | Dia 5, 10 ou 15 do mês seguinte | **Dia 10**; lembrete 2 dias antes; escalonar para substituto/gestor 5 dias após o prazo |
| D4 | Faixas de desvio (R07) | % fixa por fonte × estatística | Mediana da série; energia e diesel ±25%, GLP ±40% (inverno), refrigerante = regra R08. Meio Ambiente valida. |
| D5 | O que mostrar com o portão fechado | Nada × prévia marcada "não conferido" | Só progresso e pendências |
| D6 | Quem aprova o dado | Analista ESG Now × cliente × ambos | Cliente **confirma**, analista ESG Now **aprova** |
| D7 | Fatores no protótipo | Oficiais confirmados × demonstrativos | Oficiais se a pesquisa fechar a tempo; senão DEMONSTRATIVO bem visível |
| D8 | Refrigerante | Declaração mensal "sem recarga" × só por evento | Mensal com opção "sem recarga" (zero explícito), como a planilha já faz |
| D9 | Evidência obrigatória | Todos os registros de energia × só os com alerta | Regra: fatura obrigatória para energia e OS para recarga > 0. **Premissa da demo:** as faturas dos meses sem problema já estão na pasta do cliente (etapa 4 do processo atual) e entram como anexadas na carga inicial |
| D10 | Mês de competência da energia | Mês de leitura × mês de referência da fatura | Mês de referência da fatura (confirmar na pesquisa P11) |

---

## 11. Riscos e como evitar

| Risco | Como evitar |
|---|---|
| Querer construir demais | Seguir a ordem do §12; o "Essencial" basta para uma demo forte |
| Afirmar fator, GWP ou método errado no pitch | Só usar o que estiver confirmado no [03](03_PESQUISAS_PENDENTES.md), com fonte; senão, rotular DEMONSTRATIVO |
| Demo ao vivo quebrar | Prints + vídeo curto de backup; dados da demo já salvos num arquivo |
| Excesso de alertas (janeiro gera 9 desvios por causa das férias coletivas) | Evento de calendário registrado uma vez justifica os 9 |
| Parecer que a IA aprova dados | Slide 8 deixa claro: IA sugere, a equipe/o analista decide |
| Escopo errado por nome do combustível | Classificação vem da configuração (posse/controle do ativo), não do nome |

---

## 12. Ordem de execução sugerida

1. Fechar D1, D2, D3 e D4 (15 minutos de conversa).
2. **Info:** catálogo de fontes + config Vale Sul + config empresa B (JSON). **MA:** dicionário de dados e faixas.
3. **Info:** importação da planilha do kit + normalização. **MA:** pesquisas P1–P5.
4. **Info:** regras R01–R09 → conferir contra o gabarito do [02](02_DIAGNOSTICO_PLANILHA.md). **MA:** e-mails (slide 6) e regras (slide 4).
5. **Info:** painel + detalhe + ações. **Todos:** processo (slide 3).
6. **Info:** portão + cálculo + exportação. **MA:** tabela de fatores com fonte.
7. Extras do §5, se houver tempo.
8. Prints, vídeo de backup, slides 5, 7 e 8.
9. Ensaio cronometrado do pitch e da demo.
