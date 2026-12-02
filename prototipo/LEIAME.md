# Ecorganiza: protótipo (Time Confiança)

Protótipo do Desafio 1, "Dado certo na primeira vez". Ideia, regras e decisões: [docs/mapa](../docs/mapa/00_MAPA_GERAL.md).

## Como abrir

Dê **duplo clique em `index.html`**. Não precisa de internet, servidor nem instalação. Os dados ficam só no navegador (localStorage).

O sistema **começa vazio**: nenhuma empresa vem cadastrada. A primeira planilha importada cria a empresa, e as pessoas que aparecem nela viram contas.

## Contas e perfis

O login não é real: qualquer senha entra, ou use os botões de "Contas de demonstração". As permissões de cada perfil são aplicadas de verdade.

| Perfil | Pode |
|---|---|
| Analista ESG Now (`analista`) | Importar planilhas, criar e configurar empresas, decidir alertas, editar fatores e calcular o inventário |
| Gestor da empresa | Ver e editar todos os dados da empresa, importar planilhas, cuidar das pessoas e acessos |
| Responsável pelo setor | Ver, enviar e corrigir só o seu escopo: unidade (ou todas) × tipo de dado (ou todos), com vigência |

## Roteiro da demonstração

1. **Entrar como analista.** A visão geral está vazia e convida a importar.
2. **Importar planilha → `demo/kit_dados_recebidos.xlsx`.**
   - **Colunas:** cada informação já vem ligada à sua coluna.
   - **Estrutura:** empresa "Vale Sul Calçados", 3 unidades, 4 tipos de dado, Marta, Carla, Jorge e Ana com os setores e acessos propostos (Jorge sugerido como inativo: "Ana assumiu Igrejinha a partir de out/2026") e as férias coletivas achadas na observação.
   - Digite **Roberto** como gestor e clique em **Criar empresa e importar 120 linhas**.
3. **Visão geral:** 110 de 120 itens prontos e o mapa do inventário (✓ aprovado, ! com alerta, 2 duplicado, ✕ faltando).
4. **Inventário:** cálculo bloqueado, 10 pendências, com o que falta em cada critério.
5. **Cenários** (clique no quadrado do mapa):
   - **Taquara, energia, mai:** 63,4 MWh viraram 63.400 kWh, com o original guardado. Anexe a fatura e aceite a conversão.
   - **Parobé, energia, mar (quadrado "2"):** o mesmo valor por planilha e por e-mail. "Este é o válido" arquiva o outro, sem apagar.
   - **Igrejinha, energia, ago:** o gráfico mostra a queda de 90%. Registre como estimado (mensagem do Jorge) e peça a 2ª via ao cliente.
   - **Parobé, refrigerante, set:** os 18 kg não são rejeitados; o sistema pede a ordem de serviço.
6. **Perfis:** saia e entre como **marta**. Ela vê só Taquara e pode corrigir o dado dela, mas não decidir alertas. Um dado de Parobé aparece como "de outro setor".
7. **Pendências:** os rascunhos de e-mail para Marta, Carla e Ana (base do slide 6) e a planilha de pendências.
8. **Importar → `demo/correcoes_demo.xlsx`** (a planilha de pendências com respostas **simuladas** do cliente). **Inventário:** cálculo liberado, 120 de 120 → **Calcular inventário**.
9. **Outra empresa:** importe `demo/outra_empresa_exemplo.xlsx`. É outro layout, com título em cima e colunas "Filial", "Competência", "Item" e "Consumo", e traz os tipos da lista da equipe e um tipo desconhecido ("Água"). O assistente propõe criar a "Distribuidora Exemplo B". O Bruno, da manutenção, fica com o refrigerante em todas as unidades.

Para repetir a demonstração: na tela de entrada, **Apagar os dados de demonstração deste navegador**.

O resultado sai marcado **Demonstrativo**: os fatores oficiais de 2026 só saem com a ferramenta da FGV em fev/2027 (docs/mapa/03, P1). Tipos sem fator conferido ficam **pendentes** e travam o portão até o analista preencher em **Fatores de emissão**.

## Teste

Na raiz do repositório, rode `node prototipo/testes/teste_gabarito.js`. O teste faz o caminho todo: sistema vazio, importação do kit pela proposta de estrutura, gabarito de docs/mapa/02 §4, permissões por setor, correções, portão, cálculo e a segunda empresa.

## Onde mexer

| Quero... | Onde |
|---|---|
| Unidades, tipos por unidade, eventos, prazo | Tela **Empresa** |
| Pessoas, perfis e o que cada uma vê e edita | Tela **Pessoas e acessos** |
| Fatores oficiais | Tela **Fatores de emissão** (ou `dados/fatores.js` para o padrão) |
| Tipos de dado do catálogo, unidades aceitas, limites de desvio | `dados/catalogo_fontes.js` |
| Uma regra de conferência | `js/nucleo/regras.js` |

As camadas vão sempre no mesmo sentido: `telas → servicos → nucleo → dados`. O núcleo não toca na tela nem no navegador, por isso roda no teste do Node. Detalhes em docs/mapa/01 §9.

Terceiros: `vendor/xlsx.full.min.js` é o SheetJS Community Edition 0.20.3 (Apache 2.0); `fonts/` tem Epilogue e JetBrains Mono (SIL Open Font License).
