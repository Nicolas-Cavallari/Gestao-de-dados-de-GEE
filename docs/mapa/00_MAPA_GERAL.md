# Mapa do Projeto — Desafio 1 "Dado certo na primeira vez"

> **Time Confiança** · Solução: **Ecorganiza**
>
> Hackathon Ecovalor | ESG Now 2026 · Cliente fictício: **Vale Sul Calçados** · Documento de trabalho da equipe
>
> Base: [Guia do desafio](../Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md), slides do Kit 1 e planilha *Dados recebidos Vale Sul*.

## Arquivos deste mapa

| Arquivo | Para que serve | Quem mais usa |
|---|---|---|
| **00_MAPA_GERAL.md** (este) | Visão geral: o que entregamos, o que o sistema tem, escopo, divisão de tarefas, demo, pitch, decisões | Todos |
| [01_SISTEMA_E_DADOS.md](01_SISTEMA_E_DADOS.md) | Telas, modelo de dados, configuração por empresa, importar/exportar planilha, regras de validação, portão do cálculo | Informática (+ Meio Ambiente nas regras) |
| [02_DIAGNOSTICO_PLANILHA.md](02_DIAGNOSTICO_PLANILHA.md) | Tudo o que a planilha do kit tem de errado/estranho e **o que o sistema deve apontar ao importá-la** (gabarito do protótipo) | Todos |
| [03_PESQUISAS_PENDENTES.md](03_PESQUISAS_PENDENTES.md) | Resultado das pesquisas (fatores, GWP, métodos, selos, técnica) com fontes, e o que ainda falta confirmar | Meio Ambiente (+ Informática) |
| [prototipo/LEIAME.md](../../prototipo/LEIAME.md) | **O protótipo Ecorganiza**: como abrir, roteiro da demo, teste e onde mexer | Todos |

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

### Argumentos que vieram das pesquisas ([03](03_PESQUISAS_PENDENTES.md))
- **Por que mensal (resposta ao Roberto):** o fator de emissão da energia (SIN) é publicado **mês a mês** pelo MCTI e a ferramenta da FGV aplica fatores que variam por mês. Somar o ano e multiplicar por uma média perde precisão.
- **Os fatores chegam no fim:** a ferramenta oficial é atualizada na 2ª quinzena de fevereiro, então a versão com os fatores de 2026 deve sair em **fev/2027**, um mês antes do prazo da Vale Sul. Os dados precisam estar conferidos **antes**, para o cálculo só "plugar" os fatores.
- **Um vazamento pesa muito:** 18 kg de R-410A (GWP 1.923,5 no AR5, adotado pelo Programa) ≈ **34,6 tCO₂e**. No protótipo, isso é quase o Escopo 2 inteiro das três fábricas em jan–out (37,8 tCO₂e) e três vezes a energia de Parobé no mesmo período (ordem de grandeza, fatores demonstrativos).
- **O que a marca compradora vai querer:** selo **Prata** = inventário completo (Escopos 1 e 2) → é o nosso portão de completude. **Ouro** = completo + verificação acreditada pelo Inmetro → é a nossa trilha de auditoria.

---

## 3. O que o sistema vai ter

Solução: **Ecorganiza**, do **Time Confiança**.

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
3. **Fatores versionados.** O cálculo usa uma tabela de fatores com fonte e versão. Os fatores oficiais de 2026 só saem com a ferramenta da FGV de fev/2027 ([03, P1](03_PESQUISAS_PENDENTES.md)); até lá, o resultado aparece marcado como **DEMONSTRATIVO**.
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

**Decidido (D2):** página HTML simples com arquitetura organizada.
- `index.html` + JavaScript puro, em **camadas**: núcleo (regras de negócio, sem tela), entrada/saída (planilhas) e telas.
- Dados no `localStorage`. **SheetJS** em `vendor/` para ler e gravar .xlsx, e **Chart.js** opcional para gráficos.
- **Scripts clássicos** (sem `type="module"`) e dados em `.js`: abre com **duplo clique**, sem servidor e sem internet ([03, P14](03_PESQUISAS_PENDENTES.md)).
- Sem login: um seletor "Ver como" simula os perfis.

Estrutura de pastas e regras das camadas em [01 §9](01_SISTEMA_E_DADOS.md#9-arquitetura-do-protótipo).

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
| **Informática** | Estrutura do app (camadas do 01 §9), arquivos de dados, importação .xlsx, normalização, regras, painel, detalhe, portão, cálculo, exportação | Protótipo |
| | Testar o protótipo contra o gabarito do [02 §4](02_DIAGNOSTICO_PLANILHA.md#4-saída-esperada-do-validador-gabarito) | Demo sem surpresa |
| | Prints e vídeo curto de backup para o slide 5 | Plano B se a demo ao vivo falhar |
| **Juntos** | Processo em até 10 etapas (slide 3), ganhos (slide 7), uso de IA (slide 8), ensaio | Pitch |

---

## 8. Roteiro da demo (slide 5) — ~3 minutos

O passo a passo completo, com os cliques, está em [prototipo/LEIAME.md](../../prototipo/LEIAME.md). Em resumo:

1. **Do zero:** entrar como analista, num sistema sem nenhuma empresa.
2. **Importar** a planilha do kit. O assistente propõe as colunas e depois a estrutura: unidades, tipos de dado, quem envia cada um (Jorge já sugerido como inativo, porque a Ana assumiu em outubro) e as férias coletivas achadas na observação. Confirmar cria a Vale Sul e importa: "120 linhas, 119 itens, 1 em duplicidade, 1 faltando".
3. **Portão:** 🔒 com 10 pendências.
4. **Cenários** no registro: conversão MWh→kWh conferida com a fatura; duplicidade resolvida (o outro é arquivado, não apagado); Igrejinha agosto (−90%) registrado como estimado, com pedido da 2ª via; 18 kg de R-410A sem rejeição, com pedido da OS.
5. **Perfis:** sair e entrar como Marta. Ela vê só Taquara e pode corrigir o dela, mas não decidir alertas; num dado de Parobé, o sistema avisa que é de outro setor.
6. **Resolver:** importar a planilha de pendências respondida (`demo/correcoes_demo.xlsx`, respostas simuladas). O portão abre (🔓) e o cálculo sai por escopo, unidade, tipo e mês.
7. **Flexibilidade:** importar `demo/outra_empresa_exemplo.xlsx`, de outra empresa, com outro layout (título em cima, colunas "Filial", "Competência", "Item"), tipos da lista da equipe e um tipo desconhecido ("Água"), que vira indicador fora do inventário.

> A planilha de correções é a própria planilha de pendências do sistema, preenchida: ela demonstra que a reimportação **gera histórico** em vez de sobrescrever.

---

## 9. Checklist do pitch (8 slides, nesta ordem)

| Slide | Conteúdo | De onde sai | Responsável | Feito |
|---|---|---|---|---|
| 1 | Capa: **Time Confiança · Ecorganiza** | D1 | | [ ] |
| 2 | Problema de negócio | §1 + números do §2 + [02](02_DIAGNOSTICO_PLANILHA.md) | | [ ] |
| 3 | Processo em até 10 etapas (responsável, prazo, ponto de controle) | Guia §6 + prazos da decisão D3 | | [ ] |
| 4 | Regras de conferência | [01 §6](01_SISTEMA_E_DADOS.md#6-regras-de-validação) (versão resumida) | | [ ] |
| 5 | Ferramenta funcionando | Roteiro do §8 + prints | | [ ] |
| 6 | E-mail ao cliente (começar pelo Roberto) | Guia §7 (rascunhos) | | [ ] |
| 7 | Ganhos esperados | §2 (para o cliente, para a ESG Now, números do kit) | | [ ] |
| 8 | Uso de IA: o que ela fez × o que nós decidimos | Guia §9 + registro do que usamos | | [ ] |

> Para o slide 8, registrem desde já: em que pontos usamos IA (análise da planilha, rascunho de regras, código, este mapa) e quais decisões foram da equipe (faixas, evidências aceitas, portão, prazos, aprovação).

---

## 10. Decisões tomadas

D1 e D2 foram escolhidas pela equipe; D3–D13 foram definidas a partir do plano e das pesquisas ([03](03_PESQUISAS_PENDENTES.md)). Qualquer uma pode ser revista: basta atualizar esta tabela.

| # | Tema | Decisão | Por quê |
|---|---|---|---|
| D1 | Nomes | Equipe **Time Confiança** · solução **Ecorganiza** | Escolha da equipe |
| D2 | Tecnologia | Página HTML simples com arquitetura em camadas (§6) | Escolha da equipe |
| D3 | Prazo mensal | Envio **até o dia 10** do mês seguinte. Lembrete automático no **dia 7**. No **dia 15** sem envio, escalonar para o substituto e para o Roberto (diretor industrial) | Parobé já envia em ~8 dias, então o prazo é viável sem onerar o cliente |
| D4 | Limites de desvio (R07) | Comparação com a **mediana** dos outros meses da série. Energia e diesel **±25%**, GLP **±40%**, diesel de gerador ±50%. Refrigerante usa a R08 (qualquer recarga > 0) | Com esses limites, o kit gera só o alerta real (Igrejinha ago); com ±30% no GLP surgiriam 3 alarmes falsos de inverno |
| D5 | Portão fechado | Mostrar **só progresso e pendências**, nenhum tCO₂e parcial | Evita alguém usar número não conferido |
| D6 | Aprovação | Cliente **confirma** o dado. O sistema **aprova sozinho só o que passou em todas as regras e tem comprovante** (guia §18, passo 7); todo alerta é decidido pelo analista ESG Now, com justificativa | Não onera a operação: o analista só olha as exceções (no kit, 10 de 120 itens) |
| D7 | Fatores no protótipo | Valores de referência **com fonte**, todos rotulados **DEMONSTRATIVO**: SIN = média jan–abr/2025 (MCTI); R-410A = 1.923,5 (AR5); diesel B15 = 2,275 kgCO₂/L e GLP = 2,985 kgCO₂/kg (valores padrão do IPCC 2006, só CO₂) | Os oficiais de 2026 só saem em fev/2027 (P1). Trocar em `prototipo/dados/fatores.js` |
| D8 | Refrigerante | Declaração **mensal** com opção explícita "sem recarga" (zero confirmado); recarga > 0 exige OS | Mantém a completude mensal e separa zero de "não informado" |
| D9 | Evidência | Obrigatória: **fatura** (energia), **OS** (recarga > 0), **nota/controle** (diesel, GLP). **Premissa da demo:** comprovantes dos meses sem problema já estão na pasta do cliente (etapa 4 do processo atual) e entram como anexados na carga inicial | Rigor na regra, demo limpa |
| D10 | Mês da energia | Mês de **referência da fatura** | Simples e auditável; é o que a conta mostra |
| D11 | Escopo 2 | Só **abordagem por localização** (fator médio do SIN) | É a obrigatória no Programa Brasileiro (P6) |
| D12 | Limite organizacional | **Controle operacional**; cada ativo marca "sob controle operacional?" | Obrigatório no Programa (P7) |
| D13 | Método de fugitivas | Emissão = kg adicionados − kg recuperados, com o método exibido na tela | Abordagem simplificada baseada em compras (P5), até conferir a aba da FGV |
| D14 | Login e perfis | Login de demonstração (qualquer senha entra), com três perfis cujas permissões são aplicadas de verdade: **Analista ESG Now** (tudo, decide alertas, calcula), **Gestor da empresa** (vê e edita tudo da empresa, cuida das pessoas) e **Responsável pelo setor** (vê, envia e corrige só o seu escopo) | Mostra quem pode mexer em quê sem construir autenticação |
| D15 | Setor | O escopo de cada responsável é a combinação **unidade (ou todas) × tipo de dado (ou todos)**, com vigência. Cobre o setor por unidade (Marta em Taquara) e o setor por área (Manutenção cuidando do refrigerante em todas as unidades) | Funciona para os dois sentidos de "setor" |
| D16 | Começar do zero | Nenhuma empresa pré-cadastrada: a primeira planilha cria a empresa pelo assistente de importação (colunas → estrutura → confirmação) | A empresa nasce dos dados que o cliente já tem |
| D17 | Tipos de dado | Catálogo = tipos do kit + lista da equipe (gasolina, etanol, GNV, diesel de geradores, GLP de fogões, gás natural, resíduos orgânicos, recicláveis e rejeitos, efluentes, 9 gases refrigerantes em kg). Tipo desconhecido vira tipo novo ou é ignorado. R-22, R-290 e R-600a ficam fora do total (não são gases de Quioto) | A planilha de outro cliente não precisa ter os mesmos dados do kit |
| D18 | Identidade visual | Paleta e fontes sorteadas pela taste skill para o ramo: cinza frio com acento cobalto, Epilogue + JetBrains Mono (locais, funcionam offline). A grade do inventário é o logo e o elemento marcante | O verde fica só para "aprovado", sem competir com a marca |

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

1. ~~Fechar as decisões~~ ✅ (§10) e ~~pesquisas principais~~ ✅ ([03](03_PESQUISAS_PENDENTES.md)).
2. ~~Protótipo~~ ✅: todo o "Essencial" do §5 e quase todos os extras (gráfico da série, pendências em planilha, rascunho de e-mail, vigência de responsáveis, perfis, eventos de calendário). Como abrir e roteiro: [prototipo/LEIAME.md](../../prototipo/LEIAME.md).
3. **MA:** revisar o dicionário de dados e as faixas (`prototipo/dados/catalogo_fontes.js`); baixar a ferramenta da FGV (P1/P5), trocar os fatores demonstrativos e conferir o B16 após ago/2026 (P3).
4. **MA:** e-mails (slide 6; os rascunhos saem prontos no Painel) e regras (slide 4). **Todos:** processo (slide 3).
5. Prints e vídeo de backup da demo; slides 5, 7 e 8.
6. Ensaio cronometrado do pitch e da demo.
