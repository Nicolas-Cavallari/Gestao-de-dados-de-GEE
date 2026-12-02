# Pesquisas: o que encontramos e o que ainda falta

> Parte do [Mapa do Projeto](00_MAPA_GERAL.md). Pesquisa feita em **02/12/2026**. Cada item traz **o que entendemos**, a **fonte** e o **impacto** no Ecorganiza.
>
> Regra da equipe: **nenhum fator, GWP ou método entra no protótipo ou nos slides sem fonte anotada.** Sem fonte oficial do ciclo certo → rótulo DEMONSTRATIVO.

**Status:** ✅ respondida · 🟨 parcial (falta um passo) · ⬜ não pesquisada (decisão da equipe ou depende de algo externo)

## Resumo

| # | Tema | Status | Conclusão em uma linha |
|---|---|---|---|
| P1 | Ferramenta da FGV | 🟨 | Gratuita, nova versão todo ano na 2ª quinzena de fevereiro: a de 2026 deve sair em **fev/2027**, um mês antes do prazo da Vale Sul |
| P2 | Fator do SIN (energia) | ✅ | O MCTI publica o fator **mensal**; a ferramenta usa fatores que variam mês a mês. Valores de 2026 não encontrados |
| P3 | Biodiesel no diesel | ✅ | **B15** em 2026 (o B16 previsto para março não entrou), salvo resolução nova após ago/2026 |
| P4 | GWP do R-410A | ✅ | O PBGHG usa o **AR5**; R-410A = **1.923,5** |
| P5 | Método de fugitivas | 🟨 | Recarga sem estoque nem gás recuperado ≈ emissão (abordagem "baseada em compras"). Fórmula exata da aba da FGV não confirmada |
| P6 | Escopo 2 | ✅ | Localização **obrigatória**; escolha de compra voluntária e com critérios |
| P7 | Limites organizacionais | 🟨 | Controle operacional é **obrigatório** no PBGHG. Detalhes da Vale Sul viram premissa |
| P8 | Empilhadeira a GLP | ⬜ | Só afeta o exemplo da empresa B |
| P9 | Faixas de variação | ⬜ | Decidido pela equipe (D4), com base no histórico do kit |
| P10 | Evidências aceitáveis | ⬜ | Proposta da equipe no catálogo de fontes |
| P11 | Mês da fatura de energia | ⬜ | Decidido: mês de referência da fatura (D10) |
| P12 | Selos e prazos do Programa | ✅ | Prata = completo (Escopos 1 e 2); Ouro = completo + verificação acreditada pelo Inmetro |
| P13 | SheetJS | ✅ | Baixar do CDN oficial e servir localmente (pasta `vendor/`) |
| P14 | Abrir pelo `file://` | ✅ | Módulos ES e `fetch` de JSON falham → usar scripts clássicos e dados em `.js` |

---

## P1 — Ferramenta de cálculo do Programa Brasileiro GHG Protocol 🟨

**O que entendemos**
- A ferramenta é **gratuita e de uso livre**. Fica em `fgv.br/ghg` e o download pede um breve formulário (FAQ, perguntas 21–22).
- É **atualizada todo ano**: a nova versão sai **na segunda quinzena de fevereiro**. Métodos e fatores vêm de MME, MCTI, ANP, IPCC, DEFRA etc. (FAQ, 21).
- Os fatores e suas referências ficam **dentro da própria ferramenta**, em abas (combustão estacionária, transporte, geração de energia, GWP). Alguns mudam **mês a mês**, como o fator do SIN e o percentual de biodiesel no diesel (FAQ, 27).
- O inventário cobre o **ano-calendário anterior ao ciclo**: o Ciclo 2024 relatou 2023 (FAQ, 39). Portanto, **o ano-base 2026 é relatado no Ciclo 2027**.
- **Conclusão nossa (inferência):** a versão da ferramenta com os fatores de 2026 deve sair em **fev/2027**, cerca de um mês antes do prazo de entrega da Vale Sul (mar/2027).

**Impacto no Ecorganiza**
- Argumento forte para o pitch: os fatores chegam no fim. **Os dados precisam estar prontos e conferidos antes** para o cálculo só "plugar" os fatores. É o portão do cálculo + fatores versionados.
- `fatores.js` precisa de `origem` e `versao` (ex.: "Ferramenta GHG Protocol, versão fev/2027").

**No protótipo, por enquanto:** diesel e GLP usam os **valores padrão do IPCC 2006**, conferidos no Anexo VI do Regulamento (UE) 2018/2066: diesel 74,1 tCO₂/TJ e 43,0 TJ/Gg; GLP 63,1 tCO₂/TJ e 47,3 TJ/Gg. Daí saem 2,275 kgCO₂/L para o diesel B15 (com densidade típica de 0,84 kg/L, que é premissa, e só a parcela fóssil de 85%) e 2,985 kgCO₂/kg para o GLP. Os dois são só CO₂ e estão rotulados DEMONSTRATIVO.

**Falta:** baixar a ferramenta atual (o formulário pede dados pessoais, então **alguém da equipe faz manualmente**) e trocar esses valores em `prototipo/dados/fatores.js` pelos da ferramenta, que também traz CH₄ e N₂O.

## P2 — Fator de emissão do SIN (energia elétrica) ✅

**O que entendemos**
- O **MCTI publica mensalmente** os fatores médios de CO₂ do SIN, usados em inventários corporativos. A margem de construção e outros fatores de projeto são anuais (Nota Técnica MCTI, jun/2025).
- Desde **jan/2025**, a base de cálculo inclui mais renováveis conectadas ao SIN. Isso tende a baixar o fator, então comparar 2025 em diante com anos anteriores exige cuidado (mesma nota).
- Ordem de grandeza em 2025: jan 23,7 · fev 24,8 · mar 21,5 · abr 28,9 kg CO₂/MWh (notícias citando o MCTI). **Não encontramos os valores de 2026.**
- A ferramenta da FGV traz fatores que variam mês a mês, como o do SIN (FAQ, 27). Logo, **consumo mensal × fator do mês**.

**Impacto no Ecorganiza**
- **Argumento para o Roberto (slide 6):** a coleta mensal não é capricho. O fator da energia muda todo mês, então somar o ano e multiplicar por uma média perde precisão.
- `fatores.js`: um fator de eletricidade **por mês** (`periodo: "2026-05"`).
- Na demo: usar a média jan–abr/2025 (≈ 0,0247 tCO₂/MWh) **rotulada "DEMONSTRATIVO — fator de 2025, não de 2026"**.

## P3 — Biodiesel no diesel ✅ (com ressalva)

**O que entendemos**
- A Lei do Combustível do Futuro previa **B16 em 1º/03/2026**, mas ele **não entrou em vigor**: os testes só aprovaram até B15. A mistura obrigatória **segue em 15% (B15)**.
- Em 14/07/2026 o CNPE mudou regras de fornecimento, **sem mudar o percentual**. O governo pretendia aprovar o B16 até o fim de 2026, e os testes de B16 a B20 vão até fev/2027.
- A ferramenta já incorpora o percentual de biodiesel de cada período (FAQ, 27). O CO₂ da parcela de biodiesel é **biogênico** e é relatado separado do total fóssil. Confirmar o detalhe na ferramenta.

**Impacto no Ecorganiza**
- O cliente informa **litros de diesel comercial**, sem precisar separar biodiesel. O formulário não muda.
- `fatores.js` guarda o percentual por mês (B15) com fonte.
- **Ressalva:** não achamos nada após ago/2026. Conferir no site do MME/CNPE se houve resolução do B16 para algum mês de 2026.

## P4 — GWP do R-410A ✅

**O que entendemos**
- O PBGHG adota o **GWP-100 do AR5 do IPCC** desde os inventários de 2021 (Ciclo 2022), até nova decisão (FAQ, 28; nota técnica da FGV de 2022). AR5: CO₂ = 1, CH₄ = 28, N₂O = 265.
- O R-410A é uma mistura de **50% HFC-32 + 50% HFC-125** (em massa). GWP do AR5: **1.923,5** (tabela do CARB; algumas tabelas arredondam para 1.924 ou 1.920). Para comparação: AR4 = 2.088; AR6 ≈ 2.256 (fonte secundária).
- Não confirmamos se o Ciclo 2027 migrou para o AR6.

**Impacto no Ecorganiza**
- Ordem de grandeza (DEMONSTRATIVO): **18 kg de R-410A ≈ 34,6 tCO₂e** se toda a recarga for considerada emitida. Com o fator de energia demonstrativo do P2, isso equivale a **mais de 2 anos** da energia elétrica de Parobé (≈ 1,2 tCO₂/mês).
- **Mensagem para o pitch:** um único vazamento pode pesar mais que anos de conta de luz. Por isso o sistema não descarta os 18 kg e também não aceita sem a ordem de serviço.
- `fatores.js`: `{ gas: "R-410A", gwp: 1923.5, conjunto: "AR5", origem: "PBGHG adota AR5" }`.

## P5 — Método de emissões fugitivas (ar-condicionado) 🟨

**O que entendemos**
- A ferramenta da FGV tem uma aba **"Emissões Fugitivas"** com uma lista de gases. Gases fora de Quioto/Acordo de Paris (ex.: R-22) **não entram** no inventário (relato opcional à parte); o R-410A, que é um HFC, **entra** (FAQ, 75). Extintores: só os de CO₂ (FAQ, 76).
- A ferramenta de HFC do GHG Protocol internacional tem **três abordagens**:
  1. **Baseada em compras/vendas:** emissão = redução do estoque de gás + compras − vendas/envios para destinação. É indicada como a mais exata e simples para quem mantém os próprios equipamentos.
  2. **Por estágio do ciclo de vida:** instalação, vazamento na operação e descarte.
  3. **Triagem:** nº de equipamentos × carga × taxa de vazamento padrão. Serve só para checar se a fonte é relevante.
- Na prática: **gás comprado para recarga, sem estoque e sem gás recuperado, ≈ gás emitido.** Não confirmamos a fórmula exata da aba da FGV, pois ela exige a planilha.

**Impacto no Ecorganiza**
- O formulário de refrigerante pede: **equipamento, gás, kg adicionados, kg recuperados/enviados para destinação, motivo e OS**. Opcional: estoque de cilindros no início e no fim do mês.
- O cálculo usa `emissão = kg adicionados − kg recuperados` (abordagem simplificada), com o rótulo do método na tela.
- **Falta:** abrir a aba de fugitivas da ferramenta (junto com P1) e ajustar a fórmula, se for diferente.

## P6 — Escopo 2: localização × escolha de compra ✅

**O que entendemos**
- No PBGHG, a **abordagem de localização** (fator médio do SIN) é **obrigatória** (FAQ, 77).
- A **escolha de compra** (fator específico do contrato ou certificado) é **voluntária, adicional** e restrita a quem cumpre os critérios de qualidade do item 6.5 da Nota Técnica de Escopo 2. Ela é relatada **separadamente** (FAQ, 77–79).
- O GHG Protocol internacional está revisando o guia de Escopo 2 de 2015. Fica fora do horizonte do protótipo.

**Impacto no Ecorganiza**
- O protótipo calcula **só por localização**. A fatura basta como evidência.
- A escolha de compra fica como **versão futura**: pedir contratos do mercado livre e certificados (I-REC) como evidência extra.

## P7 — Limites organizacionais 🟨

**O que entendemos**
- O PBGHG usa **controle operacional** (relato **obrigatório**) e participação societária (adicional e opcional). No controle operacional entram **100%** das fontes sob controle da organização e **nenhuma** fora dele (FAQ, 54).

**Impacto no Ecorganiza**
- A configuração já tem `"abordagem": "controle operacional"`. Cada ativo ganha o campo **"sob controle operacional? sim/não"**: um veículo terceirizado com "não" não vira Escopo 1 de diesel.
- **Premissa declarada no pitch:** frota, caldeiras e ar-condicionado da Vale Sul são próprios e operados por ela. As perguntas do §4 continuam valendo para a implantação real.

## P12 — Selos e prazos do Programa ✅

**O que entendemos**
- **Selos:** **Bronze** = inventário parcial · **Prata** = inventário **completo** (todas as fontes de Escopo 1 e 2; Escopo 3 é opcional) · **Ouro** = completo **+ verificação por Organismo de Verificação acreditado pelo Inmetro** (material do Ciclo 2026; FAQ, 33).
- **Prazos do Ciclo 2026** (ano-base 2025): preencher o Registro Público de Emissões até **09/06/2026**, verificação até **16/06/2026**, publicação no Evento Anual, em meados de agosto (material do Ciclo 2026; FAQ, 30).

**Impacto no Ecorganiza (slides 2 e 7)**
- Uma grande marca compradora tende a exigir inventário **completo** (Prata) ou **verificado** (Ouro).
- O **portão de completude** é exatamente a condição do Prata.
- A **trilha de auditoria** (valor original, conversão, evidência, quem aprovou) é o que o verificador do Ouro vai pedir.
- O prazo da Vale Sul (mar/2027) deixa folga para uma verificação antes de junho/2027.

## P13 — SheetJS (ler/gravar .xlsx no navegador) ✅

**O que entendemos**
- O **CDN oficial é `cdn.sheetjs.com`**. Outros CDNs costumam ter versões desatualizadas.
- Build completa: `xlsx.full.min.js`. A documentação recomenda **baixar o script e servir junto com o site**, em vez de linkar o CDN em produção.
- Uso básico: `XLSX.read(arquivo)` → `XLSX.utils.sheet_to_json(aba)` para ler, e `XLSX.utils.json_to_sheet` + `XLSX.writeFile` para gravar. Conferir a assinatura exata na documentação ao implementar.

**Impacto:** `prototipo/vendor/xlsx.full.min.js` (SheetJS 0.20.3, licença Apache 2.0) dentro do projeto. A demo funciona **sem internet** no dia.

## P14 — Abrir o `index.html` direto do disco ✅

**O que entendemos**
- Os navegadores tratam arquivos locais (`file://`) como origem opaca. **`<script type="module">` e `fetch()` de arquivos locais falham por CORS**, às vezes sem mensagem clara no console (MDN e relatos da comunidade).
- Saídas: um servidor local (`python -m http.server`, extensão Live Server do VS Code) **ou** scripts clássicos sem `import`/`export`.

**Decisão:** **scripts clássicos**, organizados em pastas e com um namespace global (`window.Ecorganiza`), e dados em `.js` (`Ecorganiza.dados.valeSul = {...}`). Abre com **duplo clique**, sem instalar nada no computador da apresentação. Arquitetura em [01 §9](01_SISTEMA_E_DADOS.md#9-arquitetura-do-protótipo).

---

## Itens não pesquisados (decididos pela equipe)

| # | Situação |
|---|---|
| P8 | Empilhadeira a GLP: tratada como **combustão móvel** no exemplo da empresa B, com nota "confirmar na ferramenta" |
| P9 | Faixas de variação: decididas em **D4** a partir do histórico do kit ([02 §3.3–3.4](02_DIAGNOSTICO_PLANILHA.md)) |
| P10 | Evidências: proposta no catálogo de fontes ([01 §3.1](01_SISTEMA_E_DADOS.md#31-catálogo-de-fontes-trecho)). GLP comprado ≠ consumido quando há estoque: pedir nota + controle de consumo |
| P11 | Mês da fatura: decidido em **D10** (mês de referência da fatura) |

## Perguntas que só o cliente responde

No hackathon, viram **premissas declaradas**; na vida real, são feitas na implantação.

1. A frota é própria/controlada? Há outros veículos ou máquinas?
2. Há outras fontes além das quatro (gerador, empilhadeira, extintores de CO₂, efluentes)?
3. Quantos medidores de energia por fábrica? Compra no mercado livre?
4. Quantos equipamentos de ar-condicionado, qual gás e carga de cada? Há estoque de cilindros?
5. Quem **esclarece** e quem **aprova** cada dado? Quem são os substitutos?
6. A marca compradora exige selo Prata ou Ouro?
7. Qual a data exata da saída do Jorge e da entrada da Ana?

---

## Fontes consultadas

**Programa Brasileiro GHG Protocol (FGV)**
- FAQ do PBGHG (perguntas 21, 22, 27, 28, 30, 33, 39, 54, 75, 76, 77): https://eaesp.fgv.br/sites/eaesp.fgv.br/files/u1087/faq_ghg.pdf
- Material do Ciclo 2026 (selos e cronograma): https://eaesp.fgv.br/sites/default/files/uploads/FGVces/PROJETOS/Programa%20Brasileiro%20GHG%20Protocol/ghg_info_2026.pdf
- Página do Programa: https://eaesp.fgv.br/centros/centro-estudos-sustentabilidade/projetos/programa-brasileiro-ghg-protocol
- Nota técnica sobre GWP (AR5), via resultado de busca: https://repositorio.fgv.br/server/api/core/bitstreams/fd7bc5b9-a1b6-45f9-91b1-35624c63dd16/content

**Energia elétrica (MCTI)**
- Nota técnica MCTI jun/2025: https://cenarioenergia.com.br/wp-content/uploads/2025/06/NT_FE_jun25.pdf
- Notícia sobre a mudança na base de cálculo: https://cenarioenergia.com.br/2025/06/13/brasil-reduz-intensidade-de-carbono-na-geracao-eletrica-com-inclusao-de-novas-renovaveis-na-base-de-calculo-oficial/
- Valores mensais de 2025: https://canalsolar.com.br/emissoes-de-co%e2%82%82-geracao-eletrica-mcti/

**Combustíveis (valores padrão do IPCC 2006, usados como demonstrativos)**
- Regulamento (UE) 2018/2066, Anexo VI: https://legislation.gov.uk/eur/2018/2066/annex/VI/2020-12-31/data.xht

**Biodiesel**
- https://www.band.com.br/agro/noticias/biodiesel-cnpe-define-no-dia-12-se-mistura-obrigatoria-sobe-para-16-202603081653
- https://comprerural.com/governo-atualiza-regras-para-a-mistura-de-biodiesel-no-diesel/
- https://www.noticiasagricolas.com.br/noticia/426308
- https://www.spglobal.com/energy/en/news-research/latest-news/agriculture/081426-brazil-targets-b20-approval-by-early-2027-as-producers-push-for-higher-blends

**Refrigerantes e fugitivas**
- Tabela de GWP do CARB: https://ww2.arb.ca.gov/resources/documents/high-gwp-refrigerants
- Misturas de referência (UNEP): https://wedocs.unep.org/bitstream/handle/20.500.11822/28320/7786RefBlends_EN.pdf
- Valores de GWP do GHG Protocol (ago/2024): https://ghgprotocol.org/sites/default/files/2024-08/Global-Warming-Potential-Values%20%28August%202024%29.pdf
- Ferramenta HFC do GHG Protocol: https://ghgprotocol.org/sites/default/files/hfc-cfc_1.pdf
- Guia de emissões fugitivas da EPA: https://www.epa.gov/sites/default/files/2020-12/documents/fugitiveemissions.pdf

**Escopo 2 (revisão internacional)**
- https://www.spglobal.com/energy/en/news-research/latest-news/energy-transition/040826-brazil-renewables-market-divided-about-ghg-protocol-update

**Técnica do protótipo**
- Instalação do SheetJS: https://git.sheetjs.com/sheetjs/sheetjs/raw/tag/v0.18.5/docbits/10_install.md (documentação: https://docs.sheetjs.com)
- Módulos na web (MDN): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Modules_on_the_web
- Erro "CORS request not HTTP" (MDN): https://developer.mozilla.org/docs/Web/HTTP/CORS/Errors/CORSRequestNotHttp
