# Sistema e dados: especificação do protótipo

> Parte do [Mapa do Projeto](00_MAPA_GERAL.md). O conceito completo está no [Guia](../Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md) (Parte II). Aqui fica a versão **concreta e enxuta** para construir o protótipo.

## 1. Princípios (não negociáveis)

1. **Configuração antes da coleta.** Nada da Vale Sul fica fixo no código. Unidades, fontes, pessoas e regras vêm de um arquivo de configuração.
2. **O valor original nunca é apagado.** Conversão, correção e escolha entre duplicados geram nova versão + histórico.
3. **Alerta é pergunta, não sentença.** O sistema não apaga, não altera e não rejeita sozinho.
4. **Dois eixos separados:** *situação do fluxo* (esperado, recebido, com alerta, aprovado…) × *qualidade da evidência* (A–E).
5. **Zero ≠ vazio ≠ não se aplica ≠ estimado.** Cada um é um estado explícito.
6. **Cálculo só com dado aprovado** e passando pelo portão (§7).

---

## 2. Telas

| # | Tela | Mostra | Ações | Perfil |
|---|---|---|---|---|
| 1 | **Configuração** | Empresa, inventário, unidades, fontes por unidade, ativos, pessoas, responsabilidades, eventos de calendário | Trocar de empresa, importar/exportar config (JSON), editar listas | Analista |
| 2 | **Matriz esperada** | Tabela unidade × fonte: responsável vigente, frequência, unidade padrão, evidência, aplicável? | Exportar modelo de coleta | Analista |
| 3 | **Envio** | Formulário: escolhe unidade → só aparecem as fontes aplicáveis; campos extras por fonte (ex.: refrigerante pede gás, equipamento, OS) | Enviar, anexar evidência, marcar "medido / estimado / zero / não se aplica" | Cliente |
| 4 | **Importar / Exportar** | Resumo da importação (lidas, mapeadas, em quarentena, alertas) | Importar .xlsx/.csv, mapear nomes desconhecidos, baixar exportações | Analista |
| 5 | **Painel** | Grade **unidade × mês × fonte** com cor por status + lista de pendências + filtros (unidade, fonte, mês, pessoa, status, nível de evidência) | Abrir registro | Ambos |
| 6 | **Detalhe do registro** | Original × normalizado, regra de conversão, evidência, origem (quem, quando, canal), alertas com o **porquê**, histórico, comentários | Aprovar, questionar o cliente, corrigir (com motivo), rejeitar (com motivo), escolher entre duplicados | Analista (cliente responde) |
| 7 | **Inventário** | Portão (checklist G1–G7 + progresso). Liberado: resultado por escopo → unidade → fonte → mês, com fórmula e versão dos fatores | Escolher período, Calcular, Exportar | Analista |

Cores sugeridas da grade: cinza = esperado · azul = recebido/verificado · amarelo = com alerta/aguardando · verde = aprovado · vermelho = faltando após prazo/rejeitado · traço = não se aplica.

---

## 3. Configuração por empresa (o que muda de um cliente para outro)

Três camadas:

| Camada | Onde fica | Muda por cliente? |
|---|---|---|
| **Catálogo de fontes** (tipos de dado, unidades, conversões, evidência, regras padrão) | `dados/catalogo_fontes.js` | Não. É da ESG Now e cresce com o tempo. |
| **Configuração do cliente** (unidades, quais fontes se aplicam, ativos, pessoas, responsabilidades, eventos) | `dados/empresa_<id>.js` | Sim |
| **Registros** (o que chegou) | `localStorage` | Sim |

A **matriz de dados esperados não é cadastrada**: ela é calculada como `unidades × fontes aplicáveis × meses do período`, com chave `empresa|unidade|fonte|ativo|AAAA-MM`.

### 3.1 Catálogo de fontes (trecho)

```json
[
  {
    "id": "eletricidade_comprada",
    "nome": "Energia elétrica comprada",
    "categoria": "Energia adquirida",
    "escopo_preliminar": 2,
    "unidade_padrao": "kWh",
    "conversoes": { "kWh": 1, "MWh": 1000 },
    "aliases": ["energia elétrica", "energia", "luz"],
    "evidencia": "Fatura da distribuidora (mesma unidade, medidor e mês)",
    "aceita_zero": false,
    "desvio_max": 0.25
  },
  {
    "id": "diesel_frota",
    "nome": "Diesel, frota própria",
    "categoria": "Combustão móvel",
    "escopo_preliminar": 1,
    "unidade_padrao": "L",
    "conversoes": { "L": 1, "m³": 1000 },
    "aliases": ["diesel (frota própria)"],
    "evidencia": "Relatório do cartão-frota, notas de abastecimento ou controle de tanque",
    "aceita_zero": true,
    "desvio_max": 0.25
  },
  {
    "id": "glp_caldeira",
    "nome": "GLP, caldeira",
    "categoria": "Combustão estacionária",
    "escopo_preliminar": 1,
    "unidade_padrao": "kg",
    "conversoes": { "kg": 1, "t": 1000 },
    "aliases": ["glp (caldeira)"],
    "evidencia": "Nota fiscal de compra + controle de consumo/estoque",
    "aceita_zero": true,
    "desvio_max": 0.40
  },
  {
    "id": "refrigerante_recarga",
    "nome": "Recarga de gás refrigerante",
    "categoria": "Emissões fugitivas",
    "escopo_preliminar": 1,
    "unidade_padrao": "kg",
    "conversoes": { "kg": 1, "g": 0.001 },
    "aliases": ["gás refrigerante r-410a (recarga)"],
    "campos_extras": ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"],
    "evidencia": "Ordem de serviço (equipamento, gás, kg adicionados/recuperados)",
    "aceita_zero": true,
    "regra_especial": "R08: qualquer valor > 0 exige OS"
  },
  {
    "id": "glp_empilhadeira",
    "nome": "GLP, empilhadeiras",
    "categoria": "Combustão móvel (confirmar: P8)",
    "escopo_preliminar": 1,
    "unidade_padrao": "kg",
    "conversoes": { "kg": 1 },
    "aceita_zero": true,
    "desvio_max": 0.25
  },
  {
    "id": "diesel_gerador",
    "nome": "Diesel, gerador",
    "categoria": "Combustão estacionária",
    "escopo_preliminar": 1,
    "unidade_padrao": "L",
    "conversoes": { "L": 1, "m³": 1000 },
    "aceita_zero": true,
    "desvio_max": 0.50
  }
]
```

- **Só conversões exatas dentro da mesma dimensão** (energia→energia, volume→volume, massa→massa). L→kg ou m³ de GLP→kg exigem densidade: não converter automaticamente.
- `escopo_preliminar` é só um ponto de partida: a classificação final depende da posse/controle do ativo (configuração) e da metodologia ([03](03_PESQUISAS_PENDENTES.md)).
- Os valores de `desvio_max` são **proposta** para o Meio Ambiente validar (decisão D4).

### 3.2 Configuração da Vale Sul

```json
{
  "empresa": { "id": "vale-sul", "nome": "Vale Sul Calçados", "setor": "Calçados" },
  "inventario": { "ano_base": 2026, "periodo": ["2026-01", "2026-12"],
                  "abordagem": "controle operacional (a confirmar)", "prazo_envio_dia": 10 },
  "unidades": [
    { "id": "TAQ", "nome": "Taquara", "tipo": "Fábrica (matriz)", "aliases": ["Taquara (matriz)"],
      "fontes": ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] },
    { "id": "PAR", "nome": "Parobé", "tipo": "Fábrica", "aliases": ["Parobe"],
      "fontes": ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] },
    { "id": "IGR", "nome": "Igrejinha", "tipo": "Fábrica", "aliases": [],
      "fontes": ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] }
  ],
  "ativos": [
    { "id": "PAR-AC-EXP", "unidade": "PAR", "tipo": "Ar-condicionado", "local": "Expedição", "gas": "R-410A",
      "sob_controle_operacional": true }
  ],
  "pessoas": [
    { "id": "marta",   "nome": "Marta",   "area": "Financeiro",  "aliases": ["Marta (Financeiro)"] },
    { "id": "carla",   "nome": "Carla",   "area": "Qualidade",   "aliases": ["Carla (Qualidade)"] },
    { "id": "jorge",   "nome": "Jorge",   "area": "Manutenção",  "aliases": ["Jorge (Manutenção)"], "ativo": false },
    { "id": "ana",     "nome": "Ana",     "area": "Manutenção",  "aliases": ["Ana (Manutenção)"] },
    { "id": "roberto", "nome": "Roberto", "area": "Diretoria industrial" }
  ],
  "responsabilidades": [
    { "pessoa": "marta",   "unidade": "TAQ", "fonte": "*", "papel": "envia", "de": "2026-01" },
    { "pessoa": "carla",   "unidade": "PAR", "fonte": "*", "papel": "envia", "de": "2026-01" },
    { "pessoa": "jorge",   "unidade": "IGR", "fonte": "*", "papel": "envia", "de": "2026-01", "ate": "2026-09" },
    { "pessoa": "ana",     "unidade": "IGR", "fonte": "*", "papel": "envia", "de": "2026-10" },
    { "pessoa": "roberto", "unidade": "*",   "fonte": "*", "papel": "escalonamento", "de": "2026-01" }
  ],
  "eventos": [
    { "unidades": "*", "de": "2026-01-01", "ate": "2026-01-19", "descricao": "Férias coletivas" }
  ]
}
```

Matriz resultante: 3 unidades × 4 fontes = **12 itens/mês → 144 no ano** (120 de jan a out).

> Os papéis "quem esclarece" e "quem aprova", e os substitutos, ainda são desconhecidos no kit (só sabemos quem **enviou**). Na implantação real, confirmar com o cliente. Exemplo: refrigerante de Taquara é enviado pela Marta (Financeiro), mas quem esclarece deve ser a Manutenção.

### 3.3 Segunda empresa (prova de flexibilidade)

```json
{
  "empresa": { "id": "distribuidora-b", "nome": "Distribuidora Exemplo B (fictícia)", "setor": "Distribuição" },
  "inventario": { "ano_base": 2026, "periodo": ["2026-01", "2026-12"], "prazo_envio_dia": 5 },
  "unidades": [
    { "id": "ESC", "nome": "Escritório central", "tipo": "Escritório",
      "fontes": ["eletricidade_comprada", "refrigerante_recarga"] },
    { "id": "CD", "nome": "Centro de distribuição", "tipo": "Depósito",
      "fontes": ["eletricidade_comprada", "glp_empilhadeira", "diesel_gerador"] }
  ],
  "nao_aplicaveis": [
    { "unidade": "CD", "fonte": "diesel_frota",
      "justificativa": "Transporte terceirizado: categoria de Escopo 3, fora do limite deste inventário" }
  ],
  "pessoas": [ { "id": "paulo", "nome": "Paulo", "area": "Facilities" } ],
  "responsabilidades": [ { "pessoa": "paulo", "unidade": "*", "fonte": "*", "papel": "envia", "de": "2026-01" } ]
}
```

Matriz resultante: 2 + 3 = **5 itens/mês → 60 no ano**. O que a demo mostra com isso:
- O escritório **não recebe** formulário de GLP nem de diesel.
- O mesmo combustível cai em categorias diferentes (GLP de caldeira = estacionária; GLP de empilhadeira = móvel): a classificação vem da **fonte/ativo**, não do nome do combustível.
- "Não se aplica" tem justificativa registrada e **não é cobrado**.

---

## 4. Modelo de dados do protótipo

O guia propõe 16 entidades. No protótipo, elas viram poucas coleções, sem perder as relações:

| No guia | No protótipo |
|---|---|
| companies, inventories, sites, departments, people, responsibility_assignments, assets, site_source_applicability | Dentro de `dados/empresa_<id>.js` (§3) |
| emission_sources | `dados/catalogo_fontes.js` |
| data_requirements | **Calculado** a partir da configuração (não armazenado) |
| activity_records + evidence_files + validation_events | `registros[]`, com `evidencia`, `alertas` e `historico` dentro de cada registro |
| emission_factors | `dados/fatores.js` |
| calculation_runs + emission_results | `calculos[]` |
| (novo) | `importacoes[]`: arquivo, data, resumo, linhas em quarentena |

Departamentos ficam fora do protótipo (o kit não informa departamentos, só a área de quem envia).

### 4.1 Um registro

```json
{
  "id": "REG-0017",
  "chave": "vale-sul|TAQ|eletricidade_comprada|-|2026-05",
  "valor_original": 63.4,
  "unidade_original": "MWh",
  "valor_normalizado": 63400,
  "unidade_normalizada": "kWh",
  "conversao": { "regra": "1 MWh = 1000 kWh", "versao": "conv-v1", "por": "sistema" },
  "tipo_valor": "medido",
  "evidencia": { "nivel": "A", "arquivos": ["fatura_TAQ_2026-05.pdf"] },
  "origem": { "enviado_por": "marta", "canal": "E-mail", "recebido_em": "2026-07-20",
              "importacao": "IMP-001", "linha": 17 },
  "observacao": "",
  "status": "aprovado",
  "alertas": [ { "regra": "R06", "msg": "Convertido de MWh para kWh", "decisao": "ok", "por": "analista", "em": "..." } ],
  "historico": [
    { "em": "2026-12-02T14:00", "por": "sistema",  "acao": "importado",  "de": null, "para": 63.4 },
    { "em": "2026-12-02T14:00", "por": "sistema",  "acao": "convertido", "de": "63.4 MWh", "para": "63400 kWh" },
    { "em": "2026-12-02T14:20", "por": "analista", "acao": "aprovado",   "motivo": "Conferido com a fatura" }
  ]
}
```

`tipo_valor`: `medido` · `estimado` (exige método + justificativa) · `zero_confirmado`. "Não se aplica" fica na **configuração**, não no registro.

### 4.2 Situação do fluxo

```mermaid
stateDiagram-v2
    [*] --> Esperado
    Esperado --> Recebido: envio / importação
    Esperado --> Faltando: passou do prazo
    Faltando --> Recebido: envio
    Recebido --> Verificado: regras sem alerta
    Recebido --> ComAlerta: alguma regra disparou
    ComAlerta --> AguardandoCliente: analista pergunta
    AguardandoCliente --> Corrigido: cliente responde/anexa
    Corrigido --> Recebido: revalida
    ComAlerta --> Aprovado: analista decide com justificativa
    Verificado --> Aprovado: analista confere
    ComAlerta --> Rejeitado: motivo obrigatório
    Aprovado --> ProntoParaCalculo: fator disponível + versão congelada
```

| Estado (tela) | id (guia) |
|---|---|
| Esperado / Faltando | `expected` (faltando = esperado após o prazo) |
| Recebido | `received` |
| Verificado | `auto_checked` |
| Com alerta | `flagged` |
| Aguardando cliente | `awaiting_customer` |
| Corrigido | `corrected` |
| Aprovado | `approved` |
| Rejeitado | `rejected` |
| Pronto para cálculo | `ready_for_calculation` |

> **No protótipo:** Recebido → Verificado → Aprovado acontece na hora quando nenhuma regra fica aberta (**aprovação por regra**, guia §18 passo 7; decisão D6). Com qualquer alerta, só o analista decide. O duplicado descartado vira **Arquivado** (guardado, mas não conta). Cada mudança de situação entra no histórico do registro.

### 4.3 Qualidade da evidência

Escala A–E do guia (§16.1). Aplicação ao kit: fatura ou leitura anexada = **A**; planilha sem anexo = **C**; "coloquei o valor que eu lembrava" = **E**. Um registro pode ser A e estar "Com alerta" (mês errado na fatura), ou estar dentro do padrão e ser E. **Os dois eixos nunca se misturam.**

---

## 5. Importar e exportar planilhas

### 5.1 Fluxo de importação

1. **Ler** o arquivo (.xlsx ou .csv) com SheetJS.
2. **Preservar:** registrar a importação (nome do arquivo, data, nº de linhas) e guardar as linhas cruas.
3. **Mapear colunas** (formato do kit ou formato padrão, §5.3).
4. **Resolver nomes** por `aliases` (unidade, fonte, pessoa). Nome desconhecido → linha vai para **quarentena** (R13), nunca é descartada. O analista mapeia uma vez e o alias fica salvo.
5. **Converter tipos:** "jan/2026" → `2026-01`; data serial do Excel (46127) → `2026-04-15`; "3,1" → 3.1.
6. **Normalizar unidades** (R05/R06), guardando o original.
7. **Criar ou atualizar registros:**
   - chave nova → novo registro;
   - chave existente com **mesmo valor** → marca possível reenvio (R02);
   - chave existente com **valor diferente** vindo de arquivo de correção → **nova versão**, anterior vai para o histórico, revalida.
8. **Rodar as regras** e mostrar o resumo: *"120 linhas · 119 combinações · 1 duplicada · 1 faltando · 1 quarentena · N alertas"*.

### 5.2 Mapeamento do formato do kit

| Coluna do kit | Campo | Tratamento |
|---|---|---|
| ID | `origem.linha` | Guardado para rastrear |
| Unidade | `unidade` | Alias → id ("Taquara (matriz)" → TAQ). Sem correspondência → R13 |
| Mês | `periodo` | "jan/2026" → "2026-01". Fora do inventário → R12 |
| Fonte | `fonte` | Alias → id do catálogo. Não aplicável à unidade → R14 |
| Quantidade | `valor_original` | Número? Senão R03 (texto guardado em `observacao`) |
| Unidade de medida | `unidade_original` | Grafia (R05), conversão (R06), incompatível (R04) |
| Enviado por | `origem.enviado_por` | "Marta (Financeiro)" → marta; confere responsável vigente (R10) |
| Canal | `origem.canal` | Guardado |
| Recebido em | `origem.recebido_em` | Serial do Excel → data; confere prazo (R11) |
| Observação do cliente | `observacao` | Guardada. Palavras como "estimado", "lembrava", "a confirmar" **sugerem** R09 (o analista confirma) |

Cuidados de leitura:
- Célula numérica no .xlsx já vem como número. Texto como "3,1" precisa de leitura no padrão brasileiro.
- Texto como "1.234" é ambíguo (mil duzentos e trinta e quatro × um vírgula dois…): tratar como R03 e perguntar.
- Comparar nomes sem diferenciar maiúsculas/acentos ("Parobe" = "Parobé"), mas **exibir** o nome cadastrado.

### 5.3 Exportações

| Exportação | Conteúdo | Para quê |
|---|---|---|
| **Modelo de coleta** (.xlsx) | Uma linha por item esperado do período, **já preenchida** com chave, unidade, fonte, ativo, período, unidade padrão e responsável. O cliente preenche só quantidade, tipo do valor, evidência e observação. | Substitui a "planilha-modelo" genérica do processo atual |
| **Dados validados** (.xlsx/.csv) | Só registros aprovados, normalizados, com nível de evidência | Base do cálculo / lançamento na ferramenta oficial |
| **Pendências para o cliente** (.xlsx) | Mesmo formato do modelo de coleta, só com o que falta ou está em dúvida, e a coluna `pendencia` explicando | O cliente responde na planilha; reimportar atualiza cada item (nova versão ou complemento) |
| **Pendências por responsável** | Lista do que falta ou está em dúvida, por pessoa | Base dos e-mails de cobrança |
| **Trilha de auditoria** | Histórico completo de todos os registros | Auditoria/verificação |
| **Resultado do cálculo** | tCO₂e por escopo/unidade/fonte/mês + fatores e versões usados | Entrega ao cliente |
| **Configuração** (.json) | A configuração da empresa | Backup e reaproveitamento |

Modelo de coleta da Vale Sul para **nov/2026** (12 linhas; trecho):

| chave | unidade | fonte | período | quantidade | unidade_medida | tipo_valor | evidencia | observacao | responsável |
|---|---|---|---|---|---|---|---|---|---|
| vale-sul\|TAQ\|eletricidade_comprada\|-\|2026-11 | Taquara | Energia elétrica comprada | 2026-11 | | kWh | | | | Marta |
| vale-sul\|TAQ\|diesel_frota\|-\|2026-11 | Taquara | Diesel, frota própria | 2026-11 | | L | | | | Marta |
| vale-sul\|TAQ\|glp_caldeira\|-\|2026-11 | Taquara | GLP, caldeira | 2026-11 | | kg | | | | Marta |
| vale-sul\|TAQ\|refrigerante_recarga\|-\|2026-11 | Taquara | Recarga de gás refrigerante | 2026-11 | | kg | | | | Marta |

> Listas suspensas dentro do .xlsx não são suportadas pela versão gratuita do SheetJS; se fizerem questão, a biblioteca ExcelJS (gratuita) grava validação de dados. **Não é necessário:** a validação acontece de qualquer forma na importação.

---

## 6. Regras de validação

**Severidade:** 🔴 **Bloqueia** (o registro não pode ser aprovado até resolver) · 🟡 **Alerta** (precisa de decisão humana com justificativa) · ⚪ **Info** (só registra).

| ID | Regra | Sev. | Como verificar | Exemplo no kit | O que o sistema faz |
|---|---|---|---|---|---|
| R01 | Completude | 🔴 | Item esperado sem registro após o prazo | Taquara · set · diesel | Pendência + cobrança ao responsável vigente |
| R02 | Duplicidade | 🔴 | Dois registros com a mesma chave | Parobé · mar · energia (IDs 48 e 49) | Mesmo valor → "provável reenvio": analista escolhe o válido, o outro é **arquivado**. Valores diferentes → conflito, pergunta ao cliente |
| R03 | Quantidade não numérica | 🔴 | Não converte para número | Parobé · out · GLP "a confirmar" | Aguardando cliente; texto vira observação |
| R04 | Unidade incompatível com a fonte | 🔴 | Unidade fora de `conversoes` da fonte | (ex.: "kg" em energia) | Pede correção; não tenta adivinhar |
| R05 | Grafia da unidade | ⚪ | Igual ignorando maiúsculas | "kwh", "KWh" | Normaliza para "kWh" |
| R06 | Conversão exata | 🟡 | Unidade aceita ≠ padrão | 63,4 MWh; 3,1 m³ | Converte, guarda original e regra; o analista **confirma com o comprovante** (ou o cliente reenvia na unidade padrão) |
| R07 | Desvio do histórico | 🟡 | \|valor − mediana\| / mediana > `desvio_max` da fonte | Igrejinha · ago · energia (−90%) | Alerta com o porquê. Não altera nada |
| R08 | Evento em fonte normalmente zero | 🟡 | Refrigerante > 0 | Parobé set 18 kg; Taquara abr 2,4 e ago 1,5; Igrejinha fev 1,8 | Exige OS, equipamento, tipo de gás; **nunca rejeita automaticamente** |
| R09 | Estimado ou sem evidência obrigatória | 🟡 | `tipo_valor = estimado` ou evidência obrigatória ausente | Igrejinha · ago ("valor que eu lembrava") | Nível E; só aprova com evidência ou método de estimativa aprovado |
| R10 | Remetente fora da responsabilidade vigente | 🟡 | Pessoa sem papel "envia" para unidade+fonte+período | Ana enviando antes do cadastro; Jorge depois de set | Confirma e atualiza a matriz, mantendo o histórico |
| R11 | Fora do prazo | ⚪ | `recebido_em` > dia `prazo_envio_dia` do mês seguinte | Taquara: 9 de 10 meses | Lembrete e escalonamento (indicador de processo) |
| R12 | Período inválido | 🔴 | Mês fora do inventário ou futuro | — | Pede correção |
| R13 | Nome não reconhecido | 🔴 | Unidade/fonte/pessoa sem alias | (ex.: "Fábrica 2") | Quarentena até mapear |
| R14 | Fonte não aplicável à unidade | 🟡 | Fonte fora da lista da unidade | (ex.: GLP no escritório da empresa B) | Pergunta: erro ou equipamento novo? Pode atualizar a configuração |
| R15 | Valor negativo | 🔴 | < 0 | — | Pede correção |
| R16 | Zero onde não se espera | 🟡 | 0 em fonte com `aceita_zero: false` | (ex.: energia = 0 numa fábrica operando) | Pergunta se é "zero confirmado" |

### 6.1 Como a R07 calcula (e mostra o porquê)

```
série  = valores normalizados da mesma empresa+unidade+fonte+ativo,
         dos outros meses, sem evento de calendário
se tamanho(série) < 3: info "histórico insuficiente" e não compara
ref    = mediana(série)          // mediana, não média: um valor errado não contamina a referência
desvio = (valor − ref) / ref
se |desvio| > fonte.desvio_max: alerta
```

Mensagem: *"4.790 kWh está 90% abaixo da mediana dos outros meses de Igrejinha (47.527 kWh). É erro ou aconteceu algo? Anexe a fatura."*

### 6.2 Eventos de calendário

Férias coletivas, paradas e reformas são cadastradas **uma vez** (com unidades e datas) e:
- tiram aqueles meses da série de referência da R07;
- justificam em lote os desvios do período, com a decisão registrada.

No kit, sem o evento "férias coletivas até 19/01", **janeiro geraria 9 alertas** (energia, diesel e GLP das 3 fábricas, entre −44% e −60%).

---

## 7. Portão do cálculo

O analista escolhe o período (ex.: jan–out/2026). O cálculo só é liberado se **todos** os critérios passarem:

| # | Critério | Mensagem quando falha |
|---|---|---|
| G1 | **Completude:** todo item esperado do período tem um registro (itens "não se aplica" não contam) | "1 dado faltando: Taquara · set · Diesel" |
| G2 | **Unicidade:** nenhum item com mais de um registro ativo | "1 duplicidade: Parobé · mar · Energia" |
| G3 | **Revisão:** todo item tem exatamente um registro **Aprovado** (nenhum Recebido, Com alerta, Aguardando, Corrigido) | "5 registros com alerta sem decisão" |
| G4 | **Normalização:** todos os valores na unidade padrão da fonte | "1 valor sem unidade reconhecida" |
| G5 | **Evidência:** evidência obrigatória presente, ou estimativa com método e aprovador | "4 recargas sem ordem de serviço" |
| G6 | **Fatores:** existe fator para cada fonte × período, com fonte e versão | "Sem fator de eletricidade para out/2026" |
| G7 | **Versão congelada:** ao calcular, grava a lista de registros + versões. Qualquer alteração posterior **invalida o cálculo** e reabre o portão | "Dados alterados após o cálculo de 02/12, recalcular" |

Com o portão fechado, a tela mostra o checklist, o progresso ("110 de 120 itens prontos") e as pendências agrupadas por responsável, sem nenhum tCO₂e (decisão D5).

---

## 8. Cálculo do inventário

```
emissão (tCO₂e) = Σ por gás [ dado de atividade × fator de emissão do gás × GWP do gás ]
```

### 8.1 Tabela de fatores (`dados/fatores.js`)

```js
Ecorganiza.dados.fatores = [
  {
    id: "F-ELE-SIN-DEMO",
    fonte: "eletricidade_comprada",
    gas: "CO2",
    valor: 0.0247,                       // média jan–abr/2025 (MCTI), NÃO é o fator de 2026
    unidade: "tCO2/MWh",
    periodo: "*",                        // oficial: um fator por mês ("2026-01", "2026-02", ...)
    origem: "MCTI, fatores médios mensais do SIN 2025 (ver 03, P2)",
    versao: "demo-1",
    status: "demonstrativo"
  },
  {
    id: "F-R410A-AR5",
    fonte: "refrigerante_recarga",
    gas: "R-410A",
    gwp: 1923.5,
    conjunto: "AR5",
    origem: "PBGHG adota AR5 (FAQ, 28); R-410A = 50% HFC-32 + 50% HFC-125 (ver 03, P4)",
    versao: "demo-1",
    status: "demonstrativo"               // vira "oficial" quando conferido na ferramenta de fev/2027
  },
  {
    id: "F-DIESEL-B15",
    fonte: "diesel_frota",
    gas: "CO2",
    valor: null,                          // PREENCHER com a ferramenta da FGV (P1)
    unidade: "kgCO2/L",
    mistura_biodiesel: 0.15,              // B15 em 2026 (ver 03, P3)
    origem: "PREENCHER",
    versao: "demo-1",
    status: "pendente"
  }
];
```

- **Não colocar número sem fonte.** Fator `pendente` (sem valor) → G6 do portão fica vermelho para aquela fonte. Fator `demonstrativo` → o portão passa, mas o resultado mostra a marca **DEMONSTRATIVO**. Só fatores `oficial` geram resultado sem marca.
- Cada fator guarda: fonte/atividade, gás, valor ou GWP, unidade, período de validade, origem (documento), versão, data de entrada.
- Os oficiais de 2026 vêm da ferramenta da FGV publicada em **fev/2027** (P1). Trocar a versão **não exige mexer nos registros**, só recalcular.

### 8.2 Particularidades por fonte (detalhes em [03](03_PESQUISAS_PENDENTES.md))

| Fonte | Escopo | Como calcular no protótipo |
|---|---|---|
| Energia elétrica | 2 (só localização, D11) | kWh do mês ÷ 1000 × fator do SIN **do mês** (P2, P6) |
| Diesel da frota | 1, combustão móvel | Litros de diesel comercial (B15) × fator da ferramenta; a parcela biogênica é relatada à parte (P3) |
| GLP da caldeira | 1, combustão estacionária | kg × fatores de CO₂, CH₄ e N₂O da ferramenta × GWP AR5 (P1) |
| R-410A | 1, fugitivas | (kg adicionados − kg recuperados) × 1.923,5 ÷ 1000 (D13, P4, P5) |

### 8.3 Como mostrar o resultado

- Totais por **escopo** → por **unidade** → por **fonte** → por **mês**.
- Em cada linha, a fórmula legível: *"63.400 kWh × [fator SIN mai/2026] = … tCO₂e (fator F-ELE-SIN-2026, versão X)"*.
- Cabeçalho da execução: período, data, versão dos dados, versão dos fatores, status (oficial/demonstrativo).
- Botão Exportar.

---

## 9. Arquitetura do protótipo

Decisão D2: **página HTML simples, com arquitetura organizada**. Sem framework, sem build, sem servidor.

```
prototipo/
  index.html                  carrega os scripts na ordem abaixo
  LEIAME.md                   como abrir, roteiro da demo, teste
  css/estilo.css              identidade e componentes (um botão, um raio, uma linha)
  fonts/                      Epilogue e JetBrains Mono (woff2, OFL), para funcionar offline
  vendor/
    xlsx.full.min.js          SheetJS 0.20.3 baixado do cdn.sheetjs.com
  dados/                      SÓ dados, nenhuma lógica; nenhuma empresa pré-cadastrada
    catalogo_fontes.js        tipos de dado (kit + lista da equipe) e gases refrigerantes
    fatores.js                fatores demonstrativos ou pendentes, com fonte e versão
  js/
    ecorganiza.js             o namespace (carregado antes de tudo)
    nucleo/                   regras de negócio: NÃO toca no DOM nem no navegador (roda no Node)
      normalizacao.js         aliases, unidades, datas do Excel, números pt-BR
      matriz.js               config → itens esperados, prazos, responsável com vigência, eventos
      regras.js               R01–R16, situação do registro, nível de evidência
      portao.js               G1–G6 (+ fator por fonte, mês e gás)
      calculo.js              atividade × fator ÷ 1000 → tCO2e; assinatura para o G7
      estrutura.js            a planilha propõe a empresa: colunas, unidades, tipos, pessoas, vigências, eventos
      acesso.js               perfis e escopo (unidade × tipo): quem vê e edita o quê
    servicos/
      armazenamento.js        estado único (localStorage): sessão, empresas, registros, versões, histórico
      importacao.js           qualquer layout de planilha (mapa de colunas) ou o modelo Ecorganiza
      exportacao.js           modelo de coleta, pendências, validados, trilha, resultado
    telas/                    uma por tela; só lê o estado e chama núcleo/serviços
      entrar  inicio  dados  pendencias  enviar  registro  inventario  importar  empresa  pessoas  fatores  (+ comum)
    app.js                    entrada ou área de trabalho, menu por perfil, rotas (#registro/REG-0017)
  demo/
    kit_dados_recebidos.xlsx  a planilha do kit, como chegou
    correcoes_demo.xlsx       pendências exportadas pelo sistema, com respostas SIMULADAS do cliente
    outra_empresa_exemplo.xlsx outra empresa, outro layout, tipos da lista da equipe e um tipo desconhecido
  testes/
    teste_gabarito.js         node prototipo/testes/teste_gabarito.js → do zero ao inventário, perfis e segunda empresa
```

**Regras da arquitetura**
1. **Dependência em um sentido só:** `telas → servicos → nucleo → dados`. O núcleo nunca chama tela nem `localStorage`.
2. **Scripts clássicos com namespace** (`globalThis.Ecorganiza = { dados, nucleo, servicos, telas }`), carregados em ordem no `index.html`. Sem `type="module"` e sem `fetch` de JSON, porque isso falha ao abrir pelo `file://` ([03, P14](03_PESQUISAS_PENDENTES.md)). Resultado: abre com **duplo clique**.
3. **Mesmo código no Node:** `globalThis` existe no navegador e no Node, então o teste só faz `require` dos arquivos na mesma ordem do `index.html`, sem empacotador.
4. **Trocar de empresa = trocar de dados**, nunca de código. Nenhuma empresa vem cadastrada: a importação cria.
5. **Estado em um lugar só** (`servicos/armazenamento.js`). As telas re-renderizam a partir dele.
6. **Permissão no serviço, não só na tela:** cada ação confere o perfil (`nucleo/acesso.js`). Um responsável que tente corrigir dado de outro setor recebe erro, mesmo por fora do menu.

O `teste_gabarito.js` é a única verificação necessária: se as contagens de alertas baterem com o [gabarito](02_DIAGNOSTICO_PLANILHA.md#4-saída-esperada-do-validador-gabarito), a demo funciona.
