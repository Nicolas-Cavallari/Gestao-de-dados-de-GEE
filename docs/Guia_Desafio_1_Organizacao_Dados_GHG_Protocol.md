# Guia do Desafio 1 — Organização de dados ambientais e estrutura da solução

**Hackathon Ecovalor | ESG Now 2026 — Desafio 1: “Dado certo na primeira vez”**  
**Cliente fictício do kit:** Vale Sul Calçados  
**Objetivo deste documento:** explicar o desafio e aprofundar principalmente como modelar, receber, padronizar, validar, localizar e preparar os dados ambientais para o cálculo do inventário de GEE.

> **Ideia central:** o sistema não deve presumir que toda empresa tem três fábricas, três departamentos ou as mesmas quatro fontes de consumo da Vale Sul. Cada cliente precisa configurar sua própria estrutura. A partir dessa configuração, o sistema gera os dados que devem ser coletados, identifica o que chegou, padroniza unidades, verifica a qualidade e encaminha exceções para análise humana.

---

# Parte I — Explicação do desafio

## 1. Qual é o problema apresentado?

A ideia principal do desafio é criar uma maneira melhor de uma empresa coletar, conferir e organizar dados ambientais, evitando erros antes que eles cheguem ao cálculo do inventário de emissões de gases de efeito estufa (GEE).

Não é simplesmente um desafio de programação, nem de calcular emissões. É um desafio de **resolver um problema real de negócio usando processos, conhecimentos ambientais e tecnologia**.

O cliente fictício é a **Vale Sul Calçados**, uma empresa com:

- Três fábricas: Taquara (matriz), Parobé e Igrejinha.
- Faturamento anual de R$ 450 milhões.
- Inventário de emissões referente ao ano de 2026.
- Prazo de entrega do inventário: março de 2027.

Para calcular as emissões, a ESG Now precisa receber informações mensais de cada fábrica. No kit, os tipos de dados são:

| Informação recebida | O que representa no caso da Vale Sul |
|---|---|
| Energia elétrica | Consumo mensal de eletricidade comprado pela unidade |
| Diesel | Consumo de diesel da frota própria |
| GLP | Consumo de GLP da caldeira |
| Gás refrigerante | Recargas de gás refrigerante dos equipamentos de ar-condicionado |

No cenário simplificado do desafio, são **3 unidades × 12 meses × 4 tipos de informação = 144 combinações esperadas** para o ano inteiro, desde que as quatro fontes se apliquem às três unidades e tenham de fato atividade a reportar em todos os meses. Essa ressalva é importante: em um sistema real, nem toda fonte precisa existir em toda unidade.

O problema é que os dados chegam de maneiras diferentes, enviados por pessoas diferentes e, algumas vezes, com informações incorretas ou incompletas.

Exemplos:

- Uma pessoa informa o consumo de energia em kWh e outra em MWh.
- Alguém esquece de enviar um mês.
- Um mesmo dado é enviado duas vezes.
- Uma pessoa informa um número incorreto ou estimado de memória.
- O responsável pela manutenção sai da empresa e outra pessoa assume.
- Um consumo muito diferente dos meses anteriores pode ser um erro ou um acontecimento real.

**O grande problema é que, no processo atual, muitos desses erros só são descobertos no começo do ano seguinte.** Isso prejudica a ESG Now, que precisa correr atrás das correções, e a empresa cliente, que precisa localizar informações antigas.

## 2. Como funciona o processo atualmente?

O material apresenta um procedimento de coleta em oito etapas:

1. **Envio da planilha-modelo:** depois da assinatura do contrato, a equipe envia uma planilha ao cliente por e-mail.
2. **Preenchimento pelo cliente:** o cliente informa os dados e envia quando puder, pelo canal que preferir.
3. **Armazenamento:** a pessoa responsável pelo atendimento salva os arquivos recebidos na pasta do cliente.
4. **Recebimento de comprovantes:** para energia elétrica, também é solicitada uma foto ou PDF da conta de luz.
5. **Conferência anual:** em janeiro do ano seguinte, quando todos os meses chegaram, a equipe começa a conferir os dados.
6. **Resolução de dúvidas:** caso encontre problemas, a equipe envia um e-mail ao contato do cliente cadastrado no contrato.
7. **Lançamento na plataforma:** depois da conferência, os dados são inseridos na plataforma.
8. **Cálculo do inventário:** o inventário é calculado e enviado ao cliente para revisão.

### Onde esse processo falha?

O problema não é necessariamente a planilha. É a falta de um processo organizado de acompanhamento e validação.

Imagine que a fábrica de Igrejinha envie o consumo de energia de agosto por WhatsApp. O responsável pelo atendimento salva o número, mas não confere se ele faz sentido. Dezembro chega, ninguém lembra exatamente de onde veio aquele valor, a conta de energia não está disponível e a pessoa que enviou o dado já não trabalha mais lá.

A equipe precisa resolver um problema que poderia ter sido identificado em agosto.

## 3. O que o desafio pede para a equipe fazer?

A equipe precisa desenvolver duas coisas que trabalham juntas:

### 3.1 Um novo processo de atendimento e coleta

Desenhar como deve funcionar a comunicação entre a ESG Now e a Vale Sul, desde a solicitação dos dados até eles estarem conferidos e prontos para entrar no cálculo.

### 3.2 Uma ferramenta tecnológica de apoio

Pode ser uma planilha automatizada, formulário, página web, pequena aplicação ou automação. Não precisa ser um software complexo nem um sistema comercial completo.

O importante é demonstrar que a ferramenta realmente ajuda a evitar os problemas apresentados.

## 4. O que a planilha recebida mostra?

A planilha contém dados recebidos de janeiro a outubro de 2026. São 120 linhas de registros. Para esse intervalo, a expectativa simplificada é de 3 unidades × 10 meses × 4 fontes = 120 combinações.

A análise das linhas mostra:

| Localização | Problema observado | Tratamento esperado |
|---|---|---|
| Taquara — setembro | Não há registro de diesel. | Marcar como pendente e solicitar o dado ou justificativa. |
| Parobé — março | Energia elétrica aparece duas vezes com 51.656 kWh. | Sinalizar possível duplicidade e confirmar qual registro é válido. |
| Taquara — maio | Energia informada como 63,4 MWh. | Converter para 63.400 kWh após conferir a fatura. |
| Igrejinha — junho | Diesel informado como 3,1 m³. | Converter para 3.100 L, pois se trata de conversão entre unidades de volume, e confirmar o valor original. |
| Igrejinha — agosto | Energia informada como 4.790 kWh, mas a mensagem diz que foi um valor lembrado de memória. | Manter como estimativa/não comprovado e solicitar a segunda via da conta. Não aprovar como dado final sem validação. |
| Parobé — outubro | GLP aparece como “a confirmar”. | Não tratar texto como quantidade numérica; deixar pendente até receber o valor definitivo. |
| Parobé — setembro | Recarga de 18 kg de R-410A. | Solicitar evidência de manutenção e confirmar o tipo e a quantidade do refrigerante. O valor alto não deve ser descartado automaticamente. |

Há também inconsistências de escrita da unidade de energia (`kWh`, `KWh` e `kwh`), férias coletivas em janeiro e registros de recarga de refrigerante iguais a zero.

**Resumo da planilha:** existem 120 linhas, mas a combinação Parobé–março–energia está duplicada. Isso significa que há 119 combinações únicas de unidade, mês e fonte; a combinação ausente é Taquara–setembro–diesel. A quantidade de linhas, sozinha, poderia esconder a falta.

### Zero, ausência e não aplicável são coisas diferentes

- `0`: o cliente confirma que não houve consumo/recarga/atividade no período.
- `Não informado`: o cliente ainda não enviou o dado.
- `Não se aplica`: a fonte não existe naquela unidade ou não faz parte do limite do inventário, com justificativa cadastrada.
- `Estimado`: existe um valor provisório, mas não foi medido ou comprovado pelo método definido.
- `Pendente de confirmação`: há uma informação recebida, mas ela precisa ser esclarecida.

Esses estados não devem ser misturados em uma única célula vazia ou em um zero.

## 5. Ideia de solução: uma central de coleta e validação ambiental

Uma proposta para o protótipo é a **EcoCheck — Central de Dados Ambientais**. O nome é apenas uma sugestão.

A ideia é substituir a coleta desorganizada por e-mail, WhatsApp e planilhas individuais por um ambiente único de envio e acompanhamento.

### Como funcionaria?

1. **Cadastro da empresa e das unidades:** a ESG Now cadastra a empresa, o período do inventário, seus locais e suas fontes de emissão relevantes.
2. **Cadastro de áreas e responsáveis:** cada dado tem alguém que envia, alguém que pode esclarecer e alguém que revisa/aprova. Também há substitutos.
3. **Configuração do que deve ser coletado:** para cada unidade e fonte aplicável, o sistema define o dado necessário, a frequência, a unidade padrão e as evidências exigidas.
4. **Envio mensal:** o responsável recebe um link para informar os dados da sua unidade.
5. **Validação automática:** a ferramenta verifica campos, unidades, duplicidades, faltas e valores fora do padrão.
6. **Painel de acompanhamento:** a ESG Now visualiza as unidades e os dados pendentes, questionados, aprovados e prontos para cálculo.
7. **Correção e aprovação:** o cliente esclarece ou corrige. O sistema guarda o valor original e o histórico.
8. **Preparação para cálculo:** somente os dados aprovados e associados a uma metodologia ficam disponíveis para o cálculo do inventário.

### O que a ferramenta poderia mostrar?

Um painel por empresa com:

- Unidades cadastradas e seus responsáveis.
- Fontes de emissão aplicáveis em cada unidade.
- Dados esperados por mês.
- Dados recebidos e faltantes.
- Alertas de unidade incompatível, possível duplicidade ou variação incomum.
- Evidências anexadas.
- Nível de qualidade/evidência e situação de validação.
- Histórico de correções e aprovações.

### Tecnologias possíveis para um protótipo

| Tecnologia | Possível utilização |
|---|---|
| Google Forms ou formulário web | Entrada padronizada dos dados |
| Google Sheets ou banco de dados | Armazenamento estruturado |
| Google Apps Script ou backend simples | Validações, alertas e automações |
| HTML, CSS e JavaScript | Interface web |
| Chart.js | Gráficos de consumo e acompanhamento |

O protótipo deve demonstrar poucos cenários reais muito bem, em vez de tentar construir um sistema enorme.

## 6. Novo processo sugerido em até dez etapas

Os prazos abaixo são uma proposta para o pitch, não prazos obrigatórios do kit.

| Etapa | Responsável | Prazo sugerido | Ponto de controle |
|---|---|---|---|
| 1. Cadastrar empresa, unidades, limites e fontes | Atendimento + Meio Ambiente | Após contrato | Estrutura do inventário aprovada |
| 2. Cadastrar áreas, ativos, responsáveis e substitutos | Cliente + Atendimento | Na implantação | Matriz de responsabilidades confirmada |
| 3. Definir unidades, evidências e regras de validação | Meio Ambiente | Na implantação | Dicionário de dados aprovado |
| 4. Gerar e enviar solicitações mensais | Sistema | Após cada mês | Solicitação registrada |
| 5. Preencher e anexar evidências | Cliente | Prazo acordado | Registro recebido |
| 6. Executar validações automáticas | Sistema | Imediatamente | Alertas e pendências gerados |
| 7. Revisar dados e exceções | Meio Ambiente/Operações | Prazo acordado | Aprovar ou questionar |
| 8. Corrigir ou esclarecer | Cliente | Prazo acordado | Resposta/documento anexado |
| 9. Aprovar, bloquear versão e preparar cálculo | Meio Ambiente/Operações | Após conferência | Dado elegível para cálculo |
| 10. Consolidar inventário e revisar | ESG Now + cliente | Fechamento anual | Inventário revisado |

O sistema deve enviar lembretes e escalar atrasos para o responsável substituto ou gestor, sem depender de alguém lembrar manualmente.

## 7. Respostas às mensagens do cliente

O kit apresenta mensagens de Marta, Jorge, Carla e Roberto. O pitch pede um exemplo de e-mail ao cliente e sugere começar respondendo ao Roberto, diretor industrial.

### Resposta sugerida a Roberto

> Olá, Roberto!
>
> Entendemos a preocupação com o tempo necessário para reunir essas informações.
>
> A coleta mensal é importante porque permite identificar possíveis inconsistências enquanto os documentos e responsáveis pelas informações ainda estão facilmente disponíveis.
>
> Além disso, evitamos concentrar todo o trabalho no início do ano seguinte, reduzindo retrabalho e aumentando a confiabilidade do inventário, cuja entrega está prevista para março de 2027.
>
> Para facilitar, estamos organizando um formulário padronizado por unidade, com orientações claras e acompanhamento dos dados enviados. Dessa forma, sua equipe informa os consumos e disponibiliza os comprovantes necessários, sem precisar realizar os cálculos de emissões.
>
> Agradecemos a parceria!

### Tratamento das outras mensagens

- **Marta:** agradecer o envio; informar que 63,4 MWh equivalem a 63.400 kWh; solicitar a conferência com a fatura e manter a evidência anexada.
- **Jorge:** confirmar se 3,1 m³ de diesel é o valor correto; padronizar para 3.100 L; solicitar a segunda via da conta de energia de agosto, pois o valor informado de memória não deve ser tratado como comprovado.
- **Carla:** confirmar que o vazamento e a recarga devem ser registrados; solicitar ordem de serviço, comprovante e confirmação de que os 18 kg correspondem ao R-410A.
- **Jorge/Ana:** atualizar o responsável de Igrejinha a partir de outubro e manter o histórico de quem respondia antes.

## 8. Os oito slides obrigatórios do pitch

O material exige exatamente oito slides, nesta ordem:

| Slide | Conteúdo | O que apresentar |
|---|---|---|
| 1 | Capa | Nome da equipe e da solução |
| 2 | Problema de negócio | Processo atual e problemas concretos da Vale Sul |
| 3 | Processo de vocês | Fluxograma com até dez etapas, responsáveis, prazos e controles |
| 4 | Regras de conferência | Regras ambientais e tecnológicas para validar dados |
| 5 | Ferramenta funcionando | Demonstração ou prints do formulário, painel e alertas |
| 6 | E-mail ao cliente | Respostas às mensagens recebidas |
| 7 | Ganhos esperados | Benefícios para o cliente e para a ESG Now |
| 8 | Uso de IA | O que a IA auxiliou e quais decisões foram tomadas pela equipe |

### Demonstração recomendada no slide 5

Apresentem três cenários baseados na planilha:

1. **Envio correto:** energia de Taquara em maio chega como 63,4 MWh; o sistema identifica a unidade, converte para 63.400 kWh, guarda o valor original e pede/associa a evidência.
2. **Duplicidade:** Parobé tem duas entradas de energia em março. O painel alerta e pede confirmação antes de consolidar.
3. **Valor suspeito/sem evidência:** Igrejinha informa 4.790 kWh em agosto e declara que lembrou o valor. O sistema marca como estimativa sem evidência e solicita a conta.

Também vale mostrar que os 18 kg de R-410A em Parobé não são rejeitados por serem diferentes do histórico: o sistema pede comprovação e contextualização.

## 9. Como apresentar o uso de IA

A IA pode auxiliar a:

- Sugerir inconsistências na planilha.
- Ajudar a gerar rascunhos de regras de validação.
- Extrair possíveis campos de documentos ou mensagens.
- Ajudar na programação do protótipo.
- Sugerir respostas e melhorias no processo.

A equipe deve decidir:

- Quais dados são necessários para o inventário.
- Quais unidades de medida são válidas.
- Quais evidências são aceitáveis.
- Se uma variação representa erro ou um evento real.
- Qual metodologia de cálculo e classificação é adequada.
- Quando o registro está aprovado.

A IA é apoio à organização e análise; não deve ser apresentada como autoridade que aprova sozinha o dado ambiental.

---

# Parte II — Como organizar os dados para qualquer empresa

## 10. A principal decisão de arquitetura: não fixar a estrutura da Vale Sul

As perguntas “quantas unidades?”, “quantos setores?”, “quem cuida de cada setor?”, “quais unidades de medida?” e “quais dados precisam ser coletados?” não têm uma resposta universal.

Cada empresa pode ter:

- Uma unidade ou centenas de unidades.
- Departamentos administrativos, operacionais, manutenção, logística, produção, compras etc.
- Diferentes responsáveis por unidade, área, equipamento ou tipo de dado.
- Fontes de emissão diferentes, dependendo das operações e dos limites do inventário.
- Unidades de medida e documentos de origem diferentes.
- Frequências de coleta diferentes.

Portanto, o sistema precisa ser **configurável por empresa e por ano de inventário**. A Vale Sul é apenas uma configuração de exemplo.

O sistema não deve ter um formulário universal com os quatro campos “energia, diesel, GLP e gás refrigerante” para todas as empresas. Deve ter um catálogo de tipos de informação e montar a lista de coleta de cada cliente com base na sua estrutura e nas fontes de emissão identificadas.

## 11. Separar conceitos que parecem iguais, mas não são

Uma armadilha importante é misturar unidade, setor, fonte de emissão e responsável.

| Conceito | O que significa | Exemplo na Vale Sul |
|---|---|---|
| Empresa/organização | Cliente cujo inventário será elaborado | Vale Sul Calçados |
| Inventário | Período, limites e método de consolidação daquele levantamento | Ano-base 2026 |
| Unidade operacional/local | Fábrica, escritório, depósito, loja, centro de distribuição etc. | Taquara, Parobé e Igrejinha |
| Departamento/área | Parte da estrutura interna da empresa | Financeiro, Qualidade, Manutenção |
| Pessoa responsável | Quem envia, esclarece, revisa ou aprova determinado dado | Marta, Carla, Jorge e Ana |
| Ativo/equipamento | Equipamento ou bem que consome combustível/energia ou libera GEE | Caldeira, veículo, ar-condicionado, medidor |
| Fonte de emissão/atividade | Processo ou atividade que gera emissões e exige dados | Combustão móvel, combustão estacionária, compra de eletricidade, vazamento de refrigerante |
| Dado de atividade | Quantidade medida que será usada no cálculo | Litros de diesel, kWh, kg de GLP ou kg de refrigerante perdido |
| Escopo/categoria GHG | Classificação contábil da emissão, determinada pelas regras e limites do inventário | Escopo 1, Escopo 2 ou Escopo 3 |

**Uma unidade não é um departamento.** Taquara é uma unidade; Financeiro é um departamento. Uma fábrica pode ter vários departamentos, e um departamento central pode responder por dados de várias fábricas.

**O remetente não é necessariamente o dono operacional do dado.** A pessoa do Financeiro pode consolidar contas de energia, mas a área de manutenção pode saber qual equipamento recebeu refrigerante. O sistema deve permitir papéis diferentes.

### O que sabemos especificamente sobre a Vale Sul?

O kit informa três fábricas: Taquara, Parobé e Igrejinha. Na planilha, os dados de Taquara são enviados por Marta (Financeiro), os de Parobé por Carla (Qualidade) e os de Igrejinha por Jorge (Manutenção), depois por Ana (Manutenção). O kit também cita Roberto como diretor industrial.

Isso **não prova que a empresa tenha apenas três departamentos**, nem que cada uma dessas áreas seja responsável operacional por todas as fontes da fábrica. O que sabemos é quem enviou os registros no conjunto de dados recebido. O sistema deve confirmar a matriz de responsabilidades com o cliente durante a implantação.

## 12. Como descobrir o que cada empresa precisa informar

O primeiro passo do sistema deve ser um processo de configuração/diagnóstico. Pode ser um assistente de implantação preenchido junto com a empresa e validado por alguém que entenda de inventários de GEE.

### Etapa A — Configurar o inventário e os limites

Perguntas iniciais:

- Qual organização ou entidade legal será inventariada?
- Qual é o ano/período de referência?
- Quais unidades, filiais, fábricas, escritórios, depósitos e operações entram no inventário?
- A empresa controla operacionalmente ou financeiramente esses locais e ativos?
- Há unidades adquiridas, vendidas, alugadas ou terceirizadas durante o período?
- Qual abordagem de consolidação e quais limites organizacionais/operacionais foram definidos?

Isso é importante porque a classificação de uma fonte pode depender de quem a possui ou controla. Não se deve atribuir Escopo 1, 2 ou 3 apenas pelo nome do combustível ou departamento.

### Etapa B — Cadastrar a estrutura organizacional

O sistema deixa a empresa criar quantas unidades e departamentos forem necessários:

- Unidade: Taquara.
  - Departamento: Produção.
  - Departamento: Manutenção.
  - Departamento: Financeiro.
- Unidade: Parobé.
  - Departamento: Produção.
  - Departamento: Qualidade.
  - Departamento: Manutenção.
- Unidade: Igrejinha.
  - Departamento: Produção.
  - Departamento: Manutenção.
- Departamento central/corporativo: pode atender várias unidades.

A estrutura acima é apenas um exemplo de como modelar. O cliente deve cadastrar sua estrutura real; não se deve inventar departamentos que o kit não informa.

### Etapa C — Mapear atividades, equipamentos e fontes

Em vez de perguntar apenas “a empresa consome diesel?”, o sistema deve perguntar quais atividades e equipamentos existem em cada local.

Exemplos de perguntas:

- Há caldeiras, fornos, geradores ou outros equipamentos que queimam combustíveis?
- Há veículos ou máquinas móveis próprios ou controlados pela empresa?
- A unidade compra eletricidade? Compra vapor, calor ou refrigeração?
- Existem equipamentos de ar-condicionado, refrigeração ou sistemas de combate a incêndio com gases relevantes?
- Existem processos industriais que liberam gases diretamente?
- Há tratamento de efluentes, resíduos, uso de fertilizantes, mudanças no uso do solo ou outras atividades relevantes?
- Há transporte terceirizado, viagens, deslocamento de funcionários, bens comprados ou outras atividades de cadeia de valor, caso o inventário inclua Escopo 3?

O catálogo deve ser amplo, mas cada empresa ativa apenas as fontes que realmente se aplicam ao seu inventário. Uma oficina sem caldeira não deve receber um formulário mensal de GLP de caldeira. Uma fábrica que não tem frota própria não deve ter uma coleta de diesel da frota como se fosse obrigatória — embora possa existir dado de transporte terceirizado em outra categoria do inventário.

### Etapa D — Definir responsáveis por tipo de dado

Em vez de cadastrar só um “responsável da fábrica”, criar uma matriz de responsabilidade por dado ou fonte:

| Unidade | Fonte/dado | Quem informa | Quem pode esclarecer | Quem revisa/aprova | Substituto |
|---|---|---|---|---|---|
| Taquara | Conta de energia | A definir | A definir | Meio Ambiente/ESG Now | A definir |
| Taquara | Diesel da frota | A definir | A definir | Meio Ambiente/ESG Now | A definir |
| Taquara | GLP da caldeira | A definir | A definir | Meio Ambiente/ESG Now | A definir |
| Taquara | Recarga de refrigerante | A definir | Manutenção | Meio Ambiente/ESG Now | A definir |

Os nomes devem ser preenchidos pela empresa. Um responsável pode cuidar de várias fontes e um mesmo dado pode exigir mais de uma pessoa: uma que envia o valor e outra que confirma a evidência.

### Etapa E — Definir o padrão de coleta

Para cada tipo de dado, configurar:

- Nome e descrição do dado.
- Fonte/atividade e escopo/categoria preliminar, conforme limite do inventário.
- Unidade de medida aceita e unidade interna padronizada.
- Período e frequência de coleta (mensal, trimestral, anual, por evento, por viagem etc.).
- Unidade, departamento, equipamento, medidor ou contrato a que o dado pertence.
- Documento ou evidência exigida ou recomendada.
- Quem envia, esclarece, revisa e aprova.
- Regras de consistência, limites e comparação histórica.
- Se o campo aceita zero, estimativa, declaração de não aplicabilidade ou precisa obrigatoriamente de quantidade.

Depois dessa configuração, o sistema gera automaticamente a lista de dados esperados por período.

## 13. Estrutura conceitual dos dados

A ideia é separar o cadastro (o que existe e o que se espera coletar) dos registros efetivamente recebidos (o que a empresa informou).

### 13.1 Entidades/tabelas principais

| Entidade | O que guarda | Exemplos de campos |
|---|---|---|
| `companies` | Cadastro do cliente | id, nome, setor econômico, país |
| `inventories` | Cada ciclo/ano de inventário | company_id, ano-base, período, método de consolidação, status |
| `sites` | Unidades operacionais | company_id, nome, endereço, tipo, início/fim de operação, limites |
| `departments` | Áreas internas | site_id ou company_id, nome, departamento central ou local |
| `people` | Pessoas e vínculo | nome, e-mail, telefone/canal, ativo/inativo |
| `responsibility_assignments` | Quem faz o quê | person_id, site_id, source_id, papel, início/fim da vigência |
| `assets` | Equipamentos, veículos, medidores e instalações | site_id, tipo, identificador, combustível/refrigerante, controle/posse |
| `emission_sources` | Catálogo de fontes/atividades | nome, categoria, escopo preliminar, metodologia aplicável |
| `site_source_applicability` | Quais fontes se aplicam a qual unidade | site_id, source_id, aplicável?, justificativa, vigência |
| `data_requirements` | O que deve ser coletado | site_id, source_id, asset_id, período, frequência, unidade-padrão, evidência |
| `activity_records` | Valor de atividade que chegou | requirement_id, valor_original, unidade_original, valor_normalizado, unidade_normalizada, período, status |
| `evidence_files` | Comprovantes | record_id, arquivo, tipo, origem, data, hash/localização |
| `validation_events` | Alertas e decisões | record_id, regra, resultado, comentário, responsável, data |
| `emission_factors` | Fatores oficiais/metodológicos | fonte, unidade, gás, geografia, período de validade, versão e referência |
| `calculation_runs` | Execuções do cálculo | inventory_id, versão dos dados, versão de fatores, método, data |
| `emission_results` | Resultado calculado | record_id, escopo/categoria, gás, tCO2e, fórmula, fator aplicado |

Essa estrutura permite buscar rapidamente por empresa, ano, fábrica, departamento, equipamento, mês, fonte, pessoa, status e nível de evidência.

### 13.2 Relações simplificadas

```mermaid
erDiagram
    COMPANY ||--o{ INVENTORY : possui
    COMPANY ||--o{ SITE : possui
    SITE ||--o{ DEPARTMENT : organiza
    SITE ||--o{ ASSET : contem
    COMPANY ||--o{ PERSON : possui
    PERSON ||--o{ RESPONSIBILITY_ASSIGNMENT : recebe
    SITE ||--o{ SITE_SOURCE_APPLICABILITY : configura
    EMISSION_SOURCE ||--o{ SITE_SOURCE_APPLICABILITY : aplica
    SITE_SOURCE_APPLICABILITY ||--o{ DATA_REQUIREMENT : gera
    DATA_REQUIREMENT ||--o{ ACTIVITY_RECORD : recebe
    ACTIVITY_RECORD ||--o{ EVIDENCE_FILE : comprova
    ACTIVITY_RECORD ||--o{ VALIDATION_EVENT : valida
    ACTIVITY_RECORD ||--o{ EMISSION_RESULT : calcula
    INVENTORY ||--o{ CALCULATION_RUN : consolida
    EMISSION_FACTOR ||--o{ EMISSION_RESULT : utiliza
```

O diagrama representa uma modelagem conceitual. A implementação pode ser relacional ou documental; o essencial é preservar as relações, histórico, origem, período e rastreabilidade.

## 14. O catálogo de fontes e tipos de informação

O catálogo é a peça que permite o sistema funcionar em empresas diferentes. Ele não deve significar que todas as fontes se aplicam a todos os clientes.

### Exemplos de dados que podem ser coletados

| Grupo | Fonte/atividade | Exemplos de dado de atividade | Unidade possível (depende do método) |
|---|---|---|---|
| Energia adquirida | Eletricidade comprada | Energia consumida por medidor/conta | kWh, MWh |
| Energia adquirida | Vapor, calor ou refrigeração comprados | Quantidade adquirida/consumida | kWh, GJ, MJ, t ou unidade definida pelo fornecedor/método |
| Combustão estacionária | Caldeira, forno, gerador estacionário | Combustível consumido por equipamento | L, m³, kg, t, conforme combustível e fator |
| Combustão móvel | Veículos e máquinas móveis controlados | Combustível consumido por frota/veículo | L, kg, m³ ou outra unidade compatível |
| Emissões fugitivas | Ar-condicionado e refrigeração | Tipo de gás, carga, recarga, recuperação, vazamento estimado/medido | kg por tipo de refrigerante |
| Processos industriais | Processos que liberam GEE | Quantidade de insumo/produto ou medição de gás | Depende do processo e método |
| Resíduos | Resíduos gerados e destinação | Massa por tipo e destinação | kg, t |
| Efluentes | Volume/carga de efluente, parâmetros aplicáveis | m³, kg de carga, concentração etc. |
| Transporte de terceiros | Transporte contratado | Distância, massa transportada, combustível ou dados do transportador | km, t.km, L, kg etc. |
| Viagens e deslocamento | Viagens de negócios e deslocamento casa-trabalho | Distância, trecho, modo, passageiro, gasto, conforme método | km, passageiro-km, unidade do método |
| Compras e cadeia de valor | Bens e serviços adquiridos | Quantidade, massa, unidade física, valor gasto quando o método permitir | kg, t, unidades, R$ etc. |

**Atenção:** essa tabela é um catálogo ilustrativo de famílias de dados, não uma lista obrigatória completa nem substitui a definição das categorias e metodologias do GHG Protocol. O conjunto de dados depende do setor, do limite e das categorias incluídas no inventário.

## 15. Padronização de unidades de medida

A aplicação deve guardar dois valores:

1. **Valor original:** exatamente como o cliente informou, com a unidade original.
2. **Valor normalizado:** valor convertido para a unidade interna definida para aquela fonte.

Nunca apagar a informação original após a conversão. Isso permite auditoria e evita que uma transformação automática esconda um erro.

### Exemplo de unidades-padrão

| Tipo de dado | Unidade recebida | Unidade interna de exemplo | Conversão possível |
|---|---|---|---|
| Energia elétrica | kWh, KWh, kwh | kWh | Normalizar a escrita; MWh × 1.000 = kWh |
| Diesel | L, m³ | L | m³ × 1.000 = L, se o dado for volume de diesel |
| GLP | kg, t | kg | t × 1.000 = kg; volume para massa exige densidade adequada |
| Refrigerante | kg, t | kg, separado por tipo de gás | t × 1.000 = kg; manter R-410A separado de R-32 etc. |
| Energia térmica | MJ, GJ, kWh | unidade definida pela metodologia | Conversão energética, mantendo origem e fator apropriados |

Não se deve converter entre dimensões diferentes sem informação técnica. Por exemplo, litros de diesel não podem ser convertidos para kg sem uma densidade válida e apropriada; m³ de GLP não devem virar kg sem usar a densidade correta para o produto e condição informada. A unidade aceita depende do método e do fator de emissão utilizado.

### Exemplo prático

Entrada recebida:

```json
{
  "source": "electricity_purchased",
  "quantity_original": 63.4,
  "unit_original": "MWh"
}
```

Registro padronizado:

```json
{
  "quantity_original": 63.4,
  "unit_original": "MWh",
  "quantity_normalized": 63400,
  "unit_normalized": "kWh",
  "conversion_rule": "1 MWh = 1000 kWh",
  "conversion_status": "automatic_exact_conversion"
}
```

O sistema deve registrar quem ou qual regra executou a conversão, além da versão dessa regra.

## 16. Níveis de confiança e qualidade da informação

É melhor não criar um número de confiança misterioso, como “87% confiável”, sem uma metodologia transparente. O mais útil é separar **qualidade da evidência** de **situação da validação**.

### 16.1 Qualidade da evidência (proveniência)

Uma escala simples e explicável pode ser:

| Nível | Nome sugerido | O que significa | Exemplo |
|---|---|---|---|
| A | Evidência primária | Dado sustentado por documento primário ou medição rastreável | Conta de energia, leitura de medidor, relatório de abastecimento, ordem de serviço |
| B | Evidência documental | Dado informado com documento que permite rastrear a origem, mas requer alguma conferência | Planilha exportada de sistema, relatório interno assinado |
| C | Registro manual documentado | Dado digitado por responsável e acompanhado de método/registro interno | Planilha de controle de combustível com identificação de responsável |
| D | Estimativa justificada | Valor estimado por método descrito e aprovado | Estimativa calculada por horas de uso e consumo nominal, quando método permitido |
| E | Não comprovado ou conflitante | Dado sem evidência suficiente, lembrado de memória ou conflitante | Valor de energia de agosto de Igrejinha lembrado de memória |

A classificação precisa ser ajustada ao tipo de dado e às exigências metodológicas do inventário. Um documento não torna automaticamente o dado correto: a conta pode pertencer a outra unidade, ao mês errado ou a outro medidor.

### 16.2 Situação da validação (workflow)

Separadamente, cada registro pode ter um estado de processo:

- `expected`: esperado, ainda não recebido.
- `received`: recebido, aguardando validação.
- `auto_checked`: verificações automáticas concluídas sem bloqueio.
- `flagged`: recebeu um alerta e precisa de revisão.
- `awaiting_customer`: dúvida enviada ao cliente.
- `corrected`: cliente enviou correção ou explicação.
- `approved`: revisado e aprovado.
- `rejected`: inválido para uso, com justificativa.
- `ready_for_calculation`: aprovado e elegível para entrar no cálculo.

Um registro pode ter evidência nível A e continuar `flagged` por uma inconsistência de período. Ou pode estar dentro do padrão histórico, mas ter evidência nível E porque foi estimado de memória. Por isso as duas classificações não devem ser misturadas.

### 16.3 Alertas de anomalia não são decisões automáticas

O sistema pode marcar um consumo muito diferente dos meses anteriores, mas não deve apagá-lo, alterá-lo ou rejeitá-lo sozinho.

Exemplo: Parobé registra 18 kg de R-410A em setembro, enquanto outros meses têm zero. A diferença pode indicar vazamento e recarga real. A ação correta é solicitar ordem de serviço, identificação do equipamento e confirmação do refrigerante/quantidade.

O alerta é uma pergunta para investigar, não uma sentença de erro.

## 17. Regras de validação que fazem sentido

As regras devem ser configuradas por fonte e, quando necessário, por unidade, equipamento ou medidor.

### 17.1 Completude

- O sistema sabe quais fontes são aplicáveis a cada unidade.
- Gera a lista de dados esperados por período.
- Identifica mês sem envio.
- Permite registrar “zero atividade” e “não se aplica” de forma explícita.
- Não cobra dado de uma fonte que foi configurada como não aplicável.

### 17.2 Duplicidade

Usar uma chave que represente a granularidade real do dado. Exemplo simplificado:

`inventário + unidade + fonte + ativo/medidor + período + tipo de registro`

Não usar apenas “empresa + mês + fonte” se houver vários medidores, veículos, caldeiras ou contas legítimas na mesma unidade. Quando vários documentos fazem parte de um total, o sistema deve permitir linhas separadas e uma consolidação rastreável.

### 17.3 Unidade e formato

- Aceitar apenas unidades compatíveis com a fonte.
- Normalizar variações de escrita (`KWh`, `kwh`, `kWh`).
- Converter automaticamente somente quando a conversão for tecnicamente válida e conhecida.
- Bloquear texto em campo numérico, como “a confirmar”.
- Guardar casas decimais e precisão conforme a fonte.

### 17.4 Coerência com a estrutura da empresa

- Se a unidade não possui frota própria/controlada cadastrada, um envio de combustível para “frota própria” exige esclarecimento.
- Se não há caldeira cadastrada, um lançamento de GLP de caldeira deve ser questionado — mas pode revelar equipamento novo ou cadastro incompleto.
- Se uma pessoa não está mais ativa, o envio precisa ser encaminhado ao responsável atual ou substituto.
- Se um equipamento usa um tipo específico de refrigerante, a recarga deve ser compatível com o tipo cadastrado ou gerar alerta.

### 17.5 Comparação histórica e valores fora do padrão

Comparar o dado com:

- Meses anteriores da mesma unidade e mesma fonte.
- Mesmo mês em anos anteriores, quando disponível.
- Outros medidores equivalentes, sem presumir que unidades diferentes sejam iguais.
- Produção, área, horas de operação, turnos, dias úteis ou ocupação, quando essas variáveis explicarem o consumo.
- Calendário de férias coletivas, paradas, expansão de fábrica ou manutenção.

Não usar uma faixa única para todas as empresas. A faixa ou limite deve ser configurado com base no histórico, capacidade do equipamento, método ou justificativa técnica. O sistema deve mostrar por que disparou o alerta.

### 17.6 Coerência documental

- Conta de energia deve corresponder à unidade, medidor e mês corretos.
- Registro de combustível pode ser conciliado com cartões, notas, abastecimentos e estoques, conforme a metodologia.
- Recarga de refrigerante deve se relacionar a equipamento, tipo de gás, ordem de serviço, quantidade adicionada/recuperada e eventual vazamento.
- Dados estimados devem identificar o método de estimativa, autor, justificativa e aprovador.

### 17.7 Histórico e auditoria

Cada edição deve registrar:

- Valor anterior e novo valor.
- Pessoa ou sistema que alterou.
- Data e hora.
- Motivo da mudança.
- Evidência ou mensagem que sustenta a alteração.
- Regra de validação reexecutada.

O histórico original não deve desaparecer.

## 18. Como organizar automaticamente o que chega por canais diferentes

O sistema pode receber informação de formulário, planilha, e-mail, WhatsApp ou arquivo anexado. Porém, receber mensagens livres é mais difícil do que receber respostas estruturadas.

### Fluxo de ingestão recomendado

1. **Receber:** registrar a origem (formulário, e-mail, planilha, mensagem, arquivo) e a data de recebimento.
2. **Preservar:** guardar o arquivo/mensagem original sem sobrescrever.
3. **Extrair:** obter campos como unidade, período, fonte, quantidade, unidade, pessoa e observação. A extração pode ser por formulário, importação ou IA/OCR quando adequado.
4. **Resolver referências:** identificar a empresa, unidade, fonte, ativo, responsável e mês usando os cadastros existentes.
5. **Normalizar:** padronizar nomes e unidades, preservando o valor original.
6. **Validar:** executar regras de completude, duplicidade, aplicabilidade, unidade, histórico e evidência.
7. **Encaminhar:** aprovar automaticamente apenas verificações objetivas e de baixo risco; enviar exceções para uma pessoa.
8. **Indexar:** tornar o dado pesquisável por empresa, período, unidade, fonte, pessoa, status, documento e qualidade.
9. **Preparar para cálculo:** liberar apenas registros aprovados e associados à metodologia correta.

### Onde usar IA?

A IA pode ajudar a ler um e-mail ou documento e sugerir:

- Unidade provável.
- Mês de referência.
- Fonte provável.
- Quantidade e unidade.
- Responsável que enviou.
- Documento relacionado.
- Possível duplicidade ou anomalia.

Mas a IA deve produzir uma **sugestão estruturada**, nunca alterar silenciosamente o registro original nem aprovar sozinha um dado relevante. Se houver ambiguidade — por exemplo, “o gasto da fábrica foi 3,1” sem dizer se é m³, litros, diesel ou outro item — o sistema deve perguntar ao usuário.

### Melhor caminho para o hackathon

Para o protótipo, prefira obrigar a entrada por um formulário com campos estruturados e permitir anexos. Isso reduz muito a ambiguidade. No pitch, expliquem que e-mail/WhatsApp podem ser integrados numa versão futura, com extração assistida por IA e confirmação humana.

## 19. O inventário é calculado a partir dos dados recebidos — mas há uma etapa intermediária

O valor enviado pelo cliente normalmente é **dado de atividade**, não é ainda a emissão em CO₂ equivalente.

De forma conceitual:

`Emissões = dado de atividade × fator de emissão` 

Depois, os gases podem ser convertidos e somados em CO₂ equivalente conforme a metodologia e os potenciais de aquecimento global aplicáveis.

Exemplos conceituais:

- Litros de diesel consumidos em veículos controlados → dado de atividade de combustão móvel.
- Quantidade de GLP consumida por uma caldeira → dado de atividade de combustão estacionária.
- kWh de eletricidade comprada e consumida → dado de atividade de energia adquirida.
- Quantidade de refrigerante emitida/perdida ou estimada pelo método aplicável → dado para cálculo de emissões fugitivas.

A ferramenta deve guardar o dado de atividade separado do resultado calculado. Também deve guardar a versão do fator de emissão, fonte, unidade, ano de validade, método, gás e fórmula usada. Assim, um cálculo pode ser reproduzido posteriormente.

**Não use fatores de emissão inventados ou fixos no protótipo.** O ideal é demonstrar a coleta, validação e preparação dos dados e deixar o cálculo final condicionado à ferramenta/fatores oficiais adequados ao inventário.

---

# Parte III — Conferência com o GHG Protocol

## 20. O que o GHG Protocol muda na organização do sistema?

O GHG Protocol é uma estrutura de contabilização e relato de emissões de GEE. Ele não diz que toda empresa deve ter exatamente as mesmas unidades, departamentos ou fontes. A empresa precisa determinar seus limites organizacionais e operacionais e identificar as fontes de emissão associadas às suas atividades.

O Programa Brasileiro GHG Protocol, coordenado pela FGV EAESP em parceria com o WRI, adapta orientações ao contexto brasileiro e publica ferramentas, diretrizes e notas técnicas. A biblioteca oficial apresenta notas específicas para Escopo 1, Escopo 2 e Escopo 3; o material e os fatores de cálculo podem ser atualizados por ciclo.

### 20.1 Escopos: classificação não deve ser baseada apenas no nome do dado

| Escopo | Ideia geral | Exemplos relevantes ao kit |
|---|---|---|
| Escopo 1 | Emissões diretas de fontes próprias ou controladas pela organização inventariante | Combustão de diesel em frota própria/controlada; queima de GLP em caldeira controlada; emissões fugitivas de refrigerante em equipamento dentro do limite organizacional |
| Escopo 2 | Emissões indiretas da geração da energia elétrica, vapor, calor ou refrigeração comprados/adquiridos e consumidos | Eletricidade comprada para as fábricas |
| Escopo 3 | Outras emissões indiretas da cadeia de valor, a montante ou a jusante, não incluídas nos Escopos 1 e 2 | Transporte terceirizado, bens e serviços comprados, viagens, resíduos e outras categorias pertinentes, conforme o inventário |

A classificação concreta depende dos limites organizacionais/operacionais e da situação de controle/compra. Por exemplo, um veículo terceirizado não deve ser classificado automaticamente igual a um veículo próprio. O sistema deve permitir registrar propriedade, controle e tipo de contrato para apoiar a classificação correta.

### 20.2 Aplicação provável às quatro fontes da Vale Sul

| Informação | Tratamento provável | Condição/observação |
|---|---|---|
| Energia elétrica comprada | Escopo 2 | Confirmar que é energia adquirida e consumida pela organização dentro do limite. O Programa Brasileiro GHG Protocol prevê orientações próprias para Escopo 2 e abordagens de contabilização. |
| Diesel da frota própria | Escopo 1 — combustão móvel | Pressupõe frota própria ou controlada e combustível efetivamente consumido dentro do período. |
| GLP da caldeira | Escopo 1 — combustão estacionária | Pressupõe equipamento estacionário próprio/controlado e GLP queimado no período. |
| R-410A de ar-condicionado | Emissões fugitivas de Escopo 1, se equipamento estiver dentro do limite de controle | Registrar refrigerante específico, equipamento e dados de manutenção. A recarga pode ser uma informação de atividade, mas não se deve assumir automaticamente que toda massa comprada/adicionada corresponde exatamente à massa emitida. A metodologia escolhida precisa definir como quantificar o vazamento. |

**Importante:** esta tabela é uma leitura preliminar baseada nas descrições do kit. A classificação final precisa ser confirmada com os limites e a metodologia do inventário.

### 20.3 Refrigerantes exigem cuidado especial

No caso do R-410A, guardar apenas “18 kg de gás” é insuficiente para uma boa rastreabilidade. O ideal é armazenar:

- Tipo de refrigerante (R-410A, R-32, R-134a etc.).
- Equipamento/ativo e unidade onde está instalado.
- Quantidade adicionada na manutenção.
- Quantidade recuperada, se houver.
- Indicação de vazamento, troca de equipamento ou manutenção preventiva.
- Ordem de serviço e empresa/técnico responsável.
- Método de cálculo usado para estimar as emissões fugitivas.

Orientações do GHG Protocol para emissões fugitivas em refrigeração discutem métodos de cálculo distintos, incluindo métodos de triagem, baseados em compras/serviços e métodos de balanço de massa. Portanto, a recarga é uma evidência relevante, mas a metodologia deve especificar como transformar os registros de manutenção em emissões.

### 20.4 Dado de atividade e fator de emissão são coisas diferentes

O GHG Protocol distingue o dado de atividade — por exemplo, combustível queimado ou distância percorrida — do fator de emissão usado para converter essa atividade em emissões. Fatores variam por combustível, gás, tecnologia, geografia, período e método.

Para eletricidade, o Programa Brasileiro GHG Protocol publica orientações específicas de Escopo 2. Em determinadas situações, podem ser necessárias informações além dos kWh, como documentos relacionados à escolha de compra/atributos da energia, conforme a abordagem de relato adotada.

### 20.5 Guardar versão e origem dos fatores

Não embutir fatores de emissão permanentes e sem referência no cadastro da empresa. O sistema deve manter um repositório versionado ou integração com a fonte metodológica escolhida, registrando:

- Nome do fator e fonte oficial.
- Gás ou conjunto de gases.
- Combustível/atividade e unidade de referência.
- Geografia/país/região, quando aplicável.
- Ano ou período de validade.
- Versão da ferramenta ou documento de origem.
- Data em que o fator entrou no sistema.
- Método de cálculo e conversões necessárias.

O Programa Brasileiro GHG Protocol informa que sua ferramenta de cálculo e os fatores/métodos são atualizados periodicamente. Portanto, um inventário de 2026 precisa usar o conjunto de fatores e a metodologia aplicáveis ao ciclo/ano correspondente, confirmados quando o cálculo for executado.

---

# Parte IV — Como eu transformaria isso em um protótipo funcional

## 21. Telas mínimas para demonstrar a ideia

### Tela 1 — Cadastro/configuração do cliente

- Empresa e ano-base.
- Unidades operacionais (adicionar/remover quantas forem necessárias).
- Departamentos (adicionar/remover e relacionar a unidades ou à estrutura corporativa).
- Pessoas e papéis.
- Fontes/atividades aplicáveis por unidade.
- Ativos, medidores ou equipamentos relevantes.

### Tela 2 — Matriz de dados esperados

Uma matriz que seja construída automaticamente a partir da configuração:

| Unidade | Fonte | Responsável | Frequência | Unidade padrão | Evidência | Aplicabilidade |
|---|---|---|---|---|---|---|
| Taquara | Energia elétrica | Marta (a confirmar) | Mensal | kWh | Fatura | Sim |
| Taquara | Diesel da frota | Responsável a cadastrar | Mensal | L | Relatório/cartão/controle | Sim |
| Taquara | GLP de caldeira | Responsável a cadastrar | Mensal | kg ou unidade definida | Nota/medidor/controle | Sim |
| Taquara | Refrigerante | Manutenção a confirmar | Por evento ou mensal sem atividade | kg por tipo de gás | Ordem de serviço | Sim |

A tabela acima é ilustrativa: os responsáveis reais e as unidades devem ser confirmados na implantação. A frequência para refrigerante pode ser por evento, com declaração mensal de ausência de recarga se essa for a regra definida.

### Tela 3 — Formulário de envio

Campos dinâmicos de acordo com a fonte selecionada. Exemplo de formulário de energia:

- Unidade e medidor.
- Mês/intervalo de consumo.
- Consumo.
- Unidade original.
- Anexo da fatura.
- Observação.
- Declaração de que o valor é medido, estimado ou não aplicável.

Exemplo de formulário de manutenção/refrigerante:

- Unidade e equipamento.
- Tipo de refrigerante.
- Data do serviço.
- Quantidade adicionada e/ou recuperada.
- Motivo do serviço (vazamento, manutenção, instalação etc.).
- Ordem de serviço/nota.

### Tela 4 — Painel de qualidade e pendências

Filtros por empresa, ano-base, unidade, departamento, fonte, mês, remetente, nível de evidência e status.

Mostrar:

- Faltantes.
- Possíveis duplicidades.
- Unidades incompatíveis.
- Valores fora do histórico.
- Dados estimados.
- Evidências faltantes.
- Registros aprovados e prontos para cálculo.

### Tela 5 — Detalhe de um registro

Mostrar lado a lado:

- Valor e unidade original.
- Valor e unidade padronizados.
- Documento original.
- Dados de origem (quem, quando e por qual canal).
- Alertas disparados e regra correspondente.
- Nível de evidência.
- Histórico de mudanças.
- Comentários do cliente e do analista.
- Botões/ações para solicitar esclarecimento, corrigir, aprovar ou rejeitar com justificativa.

## 22. Uma priorização realista para o hackathon

### Essencial

1. Cadastro flexível de unidade, fonte e responsável.
2. Formulário com campos variáveis por fonte.
3. Armazenar valor original e valor padronizado.
4. Verificar ausência de dado e duplicidade.
5. Criar alertas para valores suspeitos sem rejeitar automaticamente.
6. Anexar evidências.
7. Painel com status e filtros.
8. Mostrar histórico de correções.

### Bom diferencial, se houver tempo

- Configuração de departamentos e ativos.
- Regras de aplicabilidade (“essa unidade não possui essa fonte”).
- Responsável substituto e datas de vigência.
- Importação de planilha.
- Extração assistida por IA de documentos.
- Cálculo demonstrativo com fatores oficiais versionados, apenas se a metodologia e o conjunto de fatores do inventário estiverem confirmados.

### Não priorizar no protótipo

- Integração completa com WhatsApp e várias caixas de e-mail.
- Um motor universal que classifique automaticamente qualquer documento.
- Cálculo de todas as categorias do Escopo 1, 2 e 3.
- Um sistema complexo de permissões antes de demonstrar o fluxo principal.
- Um percentual de confiança sem explicação de como ele é calculado.

## 23. Frase para defender a arquitetura no pitch

> “A nossa solução não parte de uma lista fixa de fábricas, departamentos ou consumos. Cada empresa configura sua estrutura, seus ativos, suas fontes de emissão, suas unidades de medida, suas evidências e seus responsáveis. A partir disso, o sistema gera automaticamente os dados esperados, organiza tudo por unidade, período e fonte, padroniza as medidas e identifica lacunas ou inconsistências. O dado não é descartado por ser diferente: ele recebe um alerta, é investigado e só depois pode ser aprovado para o cálculo do inventário.”

---

# Referências e leituras oficiais

As referências abaixo sustentam a parte metodológica. Para um inventário real, a equipe deve consultar a versão vigente das normas, notas técnicas, fatores e ferramentas no momento do cálculo.

1. **Programa Brasileiro GHG Protocol — FGV EAESP.** Página institucional, objetivos, biblioteca, ferramentas e materiais do programa:  
   https://eaesp.fgv.br/centros/centro-estudos-sustentabilidade/projetos/programa-brasileiro-ghg-protocol

2. **Biblioteca do Programa Brasileiro GHG Protocol — FGV EAESP.** Inclui notas técnicas separadas para Escopo 1, Escopo 2 e Escopo 3, além de diretrizes de Escopo 2. A biblioteca indicada pela FGV aparece atualizada em fevereiro de 2026:  
   https://eaesp.fgv.br/sites/default/files/uploads/FGVces/PROJETOS/Programa%20Brasileiro%20GHG%20Protocol/biblioteca_ghg_.pdf

3. **FAQ do Programa Brasileiro GHG Protocol — FGV EAESP.** Traz definições sobre limites organizacionais e operacionais e Escopos 1, 2 e 3, além de orientações de ferramentas/fatores:  
   https://eaesp.fgv.br/sites/default/files/legacy/u1087/faq_ghg.pdf

4. **GHG Protocol — Corporate Standard.** Referência do padrão corporativo para elaboração de inventários organizacionais:  
   https://ghgprotocol.org/corporate-standard

5. **GHG Protocol — Calculation Tools FAQ.** Explica a função dos fatores de emissão, dados de atividade e ferramentas de cálculo:  
   https://ghgprotocol.org/calculation-tools-faq

6. **GHG Protocol — GHG Inventory Guidance: Scope 1, Fugitive Emissions.** Orientação sobre identificação de fontes de refrigerantes, métodos de quantificação e controles de qualidade:  
   https://ghgprotocol.org/sites/default/files/2023-03/Guidance_Handbook_2019_FINAL.pdf

---

## Observação final

Este documento é um guia de concepção para o hackathon, não uma especificação metodológica completa de inventário de GEE. A estrutura proposta serve para organizar os dados e preparar a trilha de auditoria. A classificação definitiva por escopo, as metodologias de cálculo, os fatores de emissão e os critérios de evidência precisam ser confirmados com a versão aplicável do GHG Protocol/Programa Brasileiro GHG Protocol e com os limites reais de cada organização.
