# Ecorganiza: protótipo (Time Confiança)

Protótipo do Desafio 1, "Dado certo na primeira vez". Ideia, regras e decisões: [docs/mapa](../docs/mapa/00_MAPA_GERAL.md).

## Como abrir

Dê **duplo clique em `index.html`**. Não precisa de internet, servidor nem instalação. Os dados ficam só no navegador (localStorage), separados por empresa.

## Roteiro da demonstração (docs/mapa/00 §8)

1. **Configuração** e **Matriz esperada:** a Vale Sul tem 3 unidades × 4 fontes = 12 itens por mês. Troque a empresa no topo para a **Distribuidora B** e veja outra matriz (5 itens por mês, sem caldeira nem frota), sem mexer em código.
2. **Importar / Exportar → Escolher arquivo → `demo/kit_dados_recebidos.xlsx`:** 120 linhas · 119 combinações · 1 duplicada · 1 faltando · 1 texto em campo numérico.
3. **Inventário:** 🔒 bloqueado com 10 pendências, 110 de 120 itens prontos. Nenhum número antes do portão.
4. **Painel → Taquara · Energia · mai:** 63,4 MWh viraram 63.400 kWh, com o original guardado. Anexe "fatura_TAQ_2026-05.pdf" e aceite a conversão.
5. **Parobé · Energia · mar (célula "2"):** o mesmo valor chegou por planilha e por e-mail. Clique em "Este é o válido": o outro registro é arquivado, não apagado.
6. **Igrejinha · Energia · ago:** o gráfico mostra a queda de 90%. Use "Registrar como estimado" (mensagem do Jorge) e "Pedir ao cliente" (2ª via da conta).
7. **Parobé · Refrigerante · set:** os 18 kg não são rejeitados. O sistema pede a ordem de serviço, o equipamento e o gás.
8. **Painel → Pendências por responsável:** rascunhos de e-mail prontos para Marta, Carla e Ana (base do slide 6).
9. **Importar → `demo/correcoes_demo.xlsx`:** são as pendências exportadas pelo próprio sistema, com respostas **simuladas** do cliente. **Inventário:** 🔓 120 de 120 → **Calcular inventário**.
10. **Exportar:** dados validados, trilha de auditoria e o modelo de coleta de novembro (12 linhas já preenchidas).

Para repetir a demonstração: **Importar / Exportar → Zerar dados desta empresa**.

O resultado sai marcado **DEMONSTRATIVO**: os fatores oficiais de 2026 só saem com a ferramenta da FGV em fev/2027 (docs/mapa/03, P1).

## Teste

Na raiz do repositório, rode `node prototipo/testes/teste_gabarito.js`. O teste confere as regras contra o gabarito de docs/mapa/02 §4 e roda a demonstração inteira, do kit ao cálculo.

## Onde mexer

| Quero... | Arquivo |
|---|---|
| Mudar empresa, unidades, pessoas, vigências, eventos | `dados/empresa_*.js` (ou importar um .json na tela Configuração) |
| Mudar unidades aceitas, limites de desvio, comprovantes | `dados/catalogo_fontes.js` |
| Colocar os fatores oficiais | `dados/fatores.js` (`status: "oficial"`) |
| Mudar uma regra | `js/nucleo/regras.js` |

As camadas vão sempre no mesmo sentido: `telas → servicos → nucleo → dados`. O núcleo não toca na tela nem no navegador, por isso roda no teste do Node. Detalhes em docs/mapa/01 §9.

`vendor/xlsx.full.min.js` é o SheetJS Community Edition 0.20.3 (licença Apache 2.0), baixado de cdn.sheetjs.com.
