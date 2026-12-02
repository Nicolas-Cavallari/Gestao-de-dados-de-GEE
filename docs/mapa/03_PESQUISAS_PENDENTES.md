# Pesquisas pendentes

> Parte do [Mapa do Projeto](00_MAPA_GERAL.md). O que ainda **não sabemos com certeza** e precisamos confirmar antes de afirmar no pitch ou de usar no cálculo.
>
> Regra da equipe: **nenhum fator, GWP ou método entra no protótipo ou nos slides sem fonte anotada.** Sem fonte → rótulo DEMONSTRATIVO.

**Prioridade:** 🔴 Alta (destrava o cálculo ou uma afirmação do pitch) · 🟡 Média (melhora a qualidade) · ⚪ Baixa (bom saber / versão futura)

## 1. Metodologia e fatores (Meio Ambiente)

| # | Pergunta | O que destrava | Onde procurar | Prior. | Status |
|---|---|---|---|---|---|
| P1 | Qual é a **versão vigente da Ferramenta de Cálculo do Programa Brasileiro GHG Protocol** (FGV) e quais fatores ela traz para **diesel e GLP** (CO₂, CH₄, N₂O, por unidade)? Qual versão vale para um inventário de ano-base 2026? | Tabela `fatores.json`; slide 4 | Página do Programa e Biblioteca da FGV (links 1 e 2 do Guia); a própria ferramenta (planilha) | 🔴 | [ ] |
| P2 | **Fator de emissão do SIN** para 2026: a ferramenta usa o fator **mensal** ou a **média anual**? Quando os valores de 2026 são publicados? O que usar se ainda não houver o ano completo? | Cálculo do Escopo 2; regra G6 do portão | MCTI ("fatores de emissão de CO₂ da geração de energia elétrica no SIN"); notas técnicas de Escopo 2 da FGV | 🔴 | [ ] |
| P3 | **Diesel comercial tem biodiesel misturado.** Qual o percentual em cada mês de 2026 e como a ferramenta separa CO₂ fóssil e **CO₂ biogênico**? | Cálculo do diesel; o que aparece no relatório | ANP/CNPE (percentual obrigatório de biodiesel); ferramenta da FGV | 🔴 | [ ] |
| P4 | **GWP do R-410A** no conjunto adotado pela ferramenta. O R-410A é uma mistura (HFC-32 + HFC-125) e o GWP muda conforme o relatório do IPCC usado (AR4, AR5, AR6) | Cálculo de fugitivas | Ferramenta da FGV (aba de GWP/gases); nota técnica de Escopo 1 | 🔴 | [ ] |
| P5 | **Método de emissões fugitivas** para ar-condicionado: recarga = emissão? Balanço de massa? Método de triagem? Quais dados a ferramenta pede (carga nominal, kg recarregados, kg recuperados)? | Campos extras do formulário de refrigerante; como tratar os 18 kg de Parobé | Ferramenta da FGV; *GHG Protocol: Scope 1 Fugitive Emissions guidance* (link 6 do Guia) | 🔴 | [ ] |
| P6 | **Escopo 2:** abordagem por **localização** × por **escolha de compra**. Qual é obrigatória no Programa Brasileiro? Se a Vale Sul compra no mercado livre ou tem certificados (I-REC), que documentos pedir além da fatura? | Evidências de energia; slide 4 | Diretrizes de Escopo 2 da FGV (Biblioteca) | 🟡 | [ ] |
| P7 | **Limites organizacionais da Vale Sul:** controle operacional ou participação societária? Frota própria ou arrendada? Caldeiras e ar-condicionado são próprios? Existem outras fontes não listadas no kit (gerador, empilhadeira, extintor de CO₂, efluentes)? | Classificação por escopo; completude real | **Pergunta ao cliente** (no hackathon: declarar como premissa); FAQ da FGV (link 3 do Guia) | 🟡 | [ ] |
| P8 | Empilhadeira a GLP é **combustão móvel ou estacionária** na ferramenta? | Só o exemplo da empresa B (§3.3 do [01](01_SISTEMA_E_DADOS.md)) | Ferramenta da FGV | ⚪ | [ ] |

## 2. Regras de conferência (Meio Ambiente)

| # | Pergunta | O que destrava | Onde procurar | Prior. | Status |
|---|---|---|---|---|---|
| P9 | **Faixas de variação aceitáveis** por fonte. Os ±25% (energia, diesel) e ±40% (GLP) propostos fazem sentido? O que explica a variação (produção, dias úteis, turnos, temperatura)? | Parâmetro `desvio_max` (decisão D4) | Conhecimento técnico da equipe + o próprio histórico do kit ([02 §3.3–3.4](02_DIAGNOSTICO_PLANILHA.md)) | 🔴 | [ ] |
| P10 | **Evidências aceitáveis por fonte** e o nível A–E de cada uma. Ex.: diesel de tanque próprio × posto (cartão-frota); **GLP comprado ≠ GLP consumido** quando há estoque em tanque: como medir o consumo do mês? | Campo `evidencia` do catálogo; regra R09/G5 | Notas técnicas da FGV; prática de mercado; equipe de Meio Ambiente | 🔴 | [ ] |
| P11 | **Competência da fatura de energia:** a leitura (ex.: 12/04 a 11/05) não coincide com o mês civil. Usar o mês de referência da fatura ou ratear por dias? O que a ferramenta espera? | Decisão D10; regra de período | Ferramenta da FGV; notas de Escopo 2 | 🟡 | [ ] |
| P12 | O que a **marca compradora** costuma exigir: inventário publicado no Registro Público de Emissões? Selo (bronze/prata/ouro)? **Verificação por terceira parte?** | Argumento de "trilha de auditoria" nos slides 7 e 2 | Página do Programa Brasileiro GHG Protocol (Registro Público, selos) | ⚪ | [ ] |

## 3. Técnica do protótipo (Informática)

| # | Pergunta | O que destrava | Onde procurar | Prior. | Status |
|---|---|---|---|---|---|
| P13 | **SheetJS no navegador:** carregar por CDN, ler .xlsx (aba, linhas como objetos), datas (`cellDates`), gravar .xlsx | Importar/exportar | Documentação oficial do SheetJS (docs.sheetjs.com) | 🔴 | [ ] |
| P14 | **Abrir o `index.html` direto do disco** (`file://`) bloqueia `fetch()` de arquivos .json no Chrome. Saídas: carregar os JSON como `.js` (`const CONFIG = {...}`), rodar um servidor local (`python -m http.server`) ou publicar no GitHub Pages | Demo funcionar no computador da apresentação | Teste rápido no navegador que será usado | 🔴 | [ ] |
| P15 | **Limite do `localStorage`** (alguns MB por site): guardar só o **nome** do arquivo de evidência, não o arquivo | Anexos na demo | Documentação MDN | 🟡 | [ ] |
| P16 | **Chart.js**: gráfico de linha por série, destacando o ponto com alerta | Gráfico (extra) | Documentação do Chart.js | ⚪ | [ ] |
| P17 | **ExcelJS** para listas suspensas no modelo de coleta (o SheetJS gratuito não grava validação de dados) | Modelo de coleta mais amigável (opcional) | Documentação do ExcelJS | ⚪ | [ ] |

## 4. Perguntas que só o cliente responde

No hackathon, viram **premissas declaradas** no pitch; na vida real, são feitas na implantação (etapas 1–3 do processo).

1. A frota é própria/controlada? Há outros veículos ou máquinas?
2. Há outras fontes além das quatro (gerador, empilhadeira, extintores, efluentes, processos)?
3. Quantos medidores de energia por fábrica? Compra no mercado livre?
4. Quantos equipamentos de ar-condicionado, qual gás e carga de cada?
5. Quem **esclarece** e quem **aprova** cada dado? Quem são os substitutos?
6. Roberto é o ponto de **escalonamento** quando houver atraso?
7. Qual a data exata da saída do Jorge e da entrada da Ana?

## 5. Como registrar o que foi encontrado

Para cada item concluído, anotar logo abaixo da tabela:

```
P2: fator SIN 2026
- Resposta: ...
- Fonte: <documento>, <link>, versão/data de publicação
- Consultado em: dd/mm/aaaa, por: <nome>
- Impacto: atualizar fatores.json (F-ELE-SIN-2026) → status "oficial"
```

Isso também alimenta o **slide 8** (o que veio de pesquisa da equipe × o que a IA sugeriu).
