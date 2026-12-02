# Diagnóstico da planilha recebida (gabarito do protótipo)

> Parte do [Mapa do Projeto](00_MAPA_GERAL.md). Fonte: *Kit Desafio 1 — Dados recebidos Vale Sul (fictícia).xlsx*, aba "Dados recebidos". Os IDs citados são os da coluna **ID** da planilha.
>
> Para que serve: (1) material dos slides 2, 4 e 7; (2) **gabarito** para testar o protótipo: ao importar a planilha, o sistema tem que apontar exatamente o que está no §4.

## 1. Números gerais

| Item | Valor |
|---|---|
| Linhas | 120 (IDs 1–120) |
| Esperado jan–out | 3 unidades × 10 meses × 4 fontes = **120** |
| Combinações únicas | **119**: 1 duplicada (Parobé · mar · energia) e 1 faltando (Taquara · set · diesel) |
| Linhas por unidade | Taquara 39 (IDs 1–39) · Parobé 41 (IDs 40–80) · Igrejinha 40 (IDs 81–120) |
| Canais | Taquara: e-mail · Parobé: planilha (+1 e-mail, justamente o duplicado) · Igrejinha: WhatsApp |
| Remetentes | Marta (Financeiro) · Carla (Qualidade) · Jorge (Manutenção) jan–set · Ana (Manutenção) out |

> A contagem de linhas sozinha (120 = 120) **esconde** a falta. Só a comparação com a matriz esperada revela.

---

## 2. Os 7 problemas apontados pelo guia

| # | Onde | ID | O que chegou | Regra | Tratamento | Contato |
|---|---|---|---|---|---|---|
| 1 | Taquara · set · Diesel | — (entre 33 e 34) | **Nada** | R01 | Pendente; pedir o valor ou a justificativa | Marta |
| 2 | Parobé · mar · Energia | 48 e 49 | 51.656 kWh duas vezes: planilha em 06/04 e e-mail em 22/04 | R02 | Provável reenvio por outro canal; confirmar e arquivar um (não apagar) | Carla |
| 3 | Taquara · mai · Energia | 17 | 63,4 **MWh** ("a fatura nova vem em MWh") | R06 | 63.400 kWh, original guardado; conferir com a fatura. Coerente com a série (~62–65 mil kWh) | Marta |
| 4 | Igrejinha · jun · Diesel | 102 | 3,1 **m³** | R06 | 3.100 L, original guardado; confirmar. Coerente com a série (~3.000–3.350 L) | Jorge |
| 5 | Igrejinha · ago · Energia | 109 | 4.790 kWh, "valor que eu lembrava" | R07 + R09 | −90% da mediana (47.527 kWh); nível de evidência E; pedir a 2ª via da conta; **não aprovar** | Jorge / Ana |
| 6 | Parobé · out · GLP | 79 | "a confirmar" | R03 | Não é número: aguardando o valor definitivo | Carla |
| 7 | Parobé · set · R-410A | 76 | 18 kg (demais meses: 0) | R08 | Vazamento no ar-condicionado da expedição (mensagem da Carla). Pedir OS, equipamento, confirmação do gás e kg recuperados. **Não rejeitar** | Carla + Manutenção |

> Sobre o item 5: 4.790 parece ter perdido um dígito (a série gira em torno de 47 mil), mas **isso é hipótese, não correção**. O sistema pergunta, não adivinha.

---

## 3. Achados adicionais que o guia não lista

### 3.1 Mais três recargas de refrigerante sem comprovação
A regra R08 (qualquer recarga > 0 pede OS) também pega:

| ID | Onde | kg | Observação |
|---|---|---|---|
| 16 | Taquara · abr | 2,4 | Informado pela Marta (Financeiro). Quem da manutenção confirma? |
| 32 | Taquara · ago | 1,5 | Idem |
| 88 | Igrejinha · fev | 1,8 | Informado pelo Jorge |

### 3.2 O "lembrei de memória" não está na planilha
A linha 109 tem a coluna "Observação do cliente" **vazia**. A informação de que o valor foi lembrado de memória só existe na mensagem de WhatsApp do Jorge. Na conferência de janeiro, ninguém saberia.
→ Prova da necessidade do campo **"tipo do valor: medido / estimado / zero"** no formulário e de ligar a mensagem original ao registro.

### 3.3 Janeiro: tudo cai entre 44% e 60%
Férias coletivas até 19/01 (a observação aparece só nas linhas de energia: IDs 1, 40 e 81).

| Unidade | Energia | Diesel | GLP |
|---|---|---|---|
| Taquara | 32.801 kWh (−48%) | 1.121 L (−60%) | 2.103 kg (−55%) |
| Parobé | 25.317 kWh (−48%) | 766 L (−60%) | 1.462 kg (−59%) |
| Igrejinha | 26.177 kWh (−44%) | 1.229 L (−60%) | 1.295 kg (−55%) |

*(desvio em relação à mediana de fev–out da mesma série)*

São **9 alertas** de R07 se o evento não for cadastrado. Com o evento "Férias coletivas" cadastrado uma vez, os 9 ficam justificados em lote.

### 3.4 GLP sobe no inverno
| Unidade | jun | jul | ago |
|---|---|---|---|
| Taquara | +30% | +33% | +17% |
| Parobé | +22% | +22% | +17% |
| Igrejinha | +20% | +34% | +24% |

*(desvio de cada mês em relação à mediana dos outros meses de fev–out, como a R07 calcula; arredondado)*

Padrão coerente com o inverno gaúcho: **confirmar com o cliente**, mas não é erro por si só. Por isso a proposta de limite **±40% para GLP**: com ±30%, a R07 dispararia 3 alarmes falsos (IDs 23, 27 e 107). No futuro, comparar com o **mesmo mês do ano anterior** resolve melhor.

### 3.5 Atrasos e envio em lotes
Dias entre o fim do mês de referência e o recebimento (✱ = depois do dia 10 do mês seguinte):

| Mês | jan | fev | mar | abr | mai | jun | jul | ago | set | out | Atrasados |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Taquara** | 74✱ | 46✱ | 15✱ | 81✱ | 50✱ | 20✱ | **102**✱ | 71✱ | 41✱ | 10 | **9/10** |
| **Parobé** | 8 | 7 | 6 | 6 | 6 | 9 | 10 | 6 | 11✱ | 9 | **1/10** |
| **Igrejinha** | 6 | 20✱ | 20✱ | 15✱ | 4 | 19✱ | 25✱ | 16✱ | 13✱ | 25✱ | **8/10** |

- Taquara envia **por trimestre/lote**: jan–mar em 15/04, abr–jun em 20/07, jul–out em 10/11.
- O diesel de setembro de Taquara falta desde 10/11, e ninguém percebeu.
- Parobé (planilha, mensal) é o exemplo de que o envio mensal **é viável** sem sobrecarregar o cliente: bom argumento para a resposta ao Roberto.

### 3.6 A duplicidade nasceu da troca de canal
O único e-mail de Parobé é exatamente o registro duplicado (ID 49). Vários canais → duplicidade. Canal único (formulário/planilha padrão) evita isso.

### 3.7 Troca de responsável em Igrejinha
Jorge enviou os dados de setembro em 13/10; Ana enviou outubro em 25/11. "A partir de outubro" foi interpretado como **dados de outubro em diante** (vigência por período de referência). Confirmar com o cliente e manter o histórico de quem respondia antes.

### 3.8 Quem envia não é necessariamente quem sabe
Marta (Financeiro) envia energia, diesel, GLP **e refrigerante** de Taquara: provavelmente consolida. Para dúvidas de recarga, quem sabe é a manutenção. A matriz de responsabilidades precisa de "quem envia" e "quem esclarece".

### 3.9 O que a planilha atual não tem
- Coluna de **evidência** (fatura, OS, nota).
- **Tipo do valor** (medido / estimado / zero confirmado).
- **Ativo/equipamento** e **medidor**.
- Tipo de gás como campo próprio (hoje está embutido no nome da fonte: "Gás refrigerante R-410A (recarga)").
- Grafia livre da unidade de medida: "kWh", "KWh" (ID 65) e "kwh" (IDs 81, 85, 89).

O **modelo de coleta** gerado pelo sistema ([01 §5.3](01_SISTEMA_E_DADOS.md#53-exportações)) resolve cada um desses pontos.

---

## 4. Saída esperada do validador (gabarito)

**Premissas:** limites R07 de energia/diesel ±25% e GLP ±40%; evento "Férias coletivas 01–19/01" cadastrado; Ana responsável por Igrejinha a partir de out; prazo dia 10; evidências conforme a premissa D9 do [mapa](00_MAPA_GERAL.md#10-decisões-tomadas).

| Regra | Qtde | Onde |
|---|---|---|
| R01 Completude | 1 | Taquara · set · Diesel |
| R02 Duplicidade | 1 par | IDs 48 + 49 |
| R03 Não numérico | 1 | ID 79 |
| R04 Unidade incompatível | 0 | — |
| R05 Grafia | 4 | IDs 65, 81, 85, 89 |
| R06 Conversão | 2 | IDs 17, 102 |
| R07 Desvio | 1 | ID 109 |
| R08 Recarga | 4 | IDs 16, 32, 76, 88 |
| R09 Estimado | 1 | ID 109 (depois que o analista registra a mensagem do Jorge) |
| R10 Responsável | 0 | — |
| R11 Prazo | 19 meses (72 registros) | Taquara 9 · Igrejinha 8 · Parobé 2: set e mar, cujo reenvio por e-mail (22/04, o registro duplicado) chegou depois do prazo. Contando só o 1º envio de cada mês, são 18 (tabela do §3.5) |
| R12–R16 | 0 | — |

**Variações para testar:**
- Sem o evento de calendário → R07 = **10** (os 9 de janeiro + ID 109).
- GLP com limite ±30% → R07 ganha **+3** (IDs 23, 27, 107).
- Sem Ana cadastrada → R10 = **4** (IDs 117–120).

**Portão jan–out/2026 logo após a importação:** 🔒 **10 pendências**, **110 de 120 itens prontos**:
1 faltando (R01) · 1 duplicidade (R02) · 1 não numérico (R03) · 1 desvio/estimado (R07+R09) · 4 recargas sem OS (R08) · 2 conversões aguardando evidência (R06).

---

## 5. O que pedir a cada pessoa

Complementa os rascunhos do [Guia §7](../Guia_Desafio_1_Organizacao_Dados_GHG_Protocol.md) com os achados do §3 (o guia não cita as recargas menores, o diesel faltando de setembro nem o GLP de outubro nas respostas).

| Pessoa | O que pedir | Itens |
|---|---|---|
| **Marta** (Taquara) | Confirmar 63,4 MWh = 63.400 kWh e anexar a fatura de maio · enviar o **diesel de setembro** · indicar quem da manutenção confirma as recargas de abr (2,4 kg) e ago (1,5 kg) e as OS · combinar o envio mensal até o dia 10 | IDs 17, 16, 32 + faltante |
| **Carla** (Parobé) | Qual registro de energia de março vale · **valor do GLP de outubro** · OS do vazamento de setembro (equipamento, gás, 18 kg adicionados, kg recuperados) | IDs 48/49, 79, 76 |
| **Jorge → Ana** (Igrejinha) | Confirmar 3,1 m³ = 3.100 L de diesel em junho · **2ª via da conta de energia de agosto** · OS da recarga de fevereiro (1,8 kg) · confirmar que Ana responde desde os dados de outubro | IDs 102, 109, 88 |
| **Roberto** (diretor) | Por que mensal: erro descoberto no mês ainda tem conta, nota e pessoa disponíveis. O fator de emissão da energia muda **todo mês** (MCTI), então o dado mensal deixa o cálculo mais preciso. Parobé já faz em ~8 dias sem esforço extra. O formulário só pede o que se aplica a cada unidade | Slide 6 (começar por ele) |
