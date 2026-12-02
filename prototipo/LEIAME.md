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

## Como funciona

São três passos, sempre na barra de cima:

1. **Importar:** arraste a planilha. O Ecorganiza mostra o que cada coluna traz e o que encontrou (unidades, tipos de dado, pessoas, meses). Confira e clique em **Organizar**.
2. **Revisar:** a planilha organizada, um tipo de dado por linha e um mês por coluna. Verde está conferido, amarelo precisa de conferência, vermelho não veio. Clique num valor para abrir o painel do dado: o problema em uma frase, os meses com a linha de cada um na planilha original, quem envia e a correção ali mesmo. **Resolver pendências** passa por elas uma a uma.
3. **Exportar:** a prévia da planilha padronizada e **Baixar planilha**. A aba "Dados padronizados" (um dado por linha, cabeçalho na linha 1) é a que entra na plataforma da ESG Now. "Resumo por mês" é para ler, "Pendências" só aparece se faltar algo e "Emissões" entra depois do cálculo.

Importar de novo atualiza sem duplicar: valor igual não muda nada, valor diferente vira versão nova (o anterior fica no histórico) e mês novo entra.

## Roteiro da demonstração

1. **Entrar como analista** e arrastar `demo/kit_dados_recebidos.xlsx`. Confira a proposta (Vale Sul Calçados, 3 unidades, 4 tipos, Marta, Carla, Jorge e Ana, férias coletivas achadas na observação) e clique em **Organizar 120 linhas**.
2. **Revisar:** 110 de 120 conferidos. Clique em **Resolver 10 pendências**:
   - **Taquara, diesel, set (vermelho):** não veio. O painel mostra em que linhas estão os outros dados de setembro e quem envia. Preencha 2.790 L com o comprovante.
   - **Taquara, energia, mai:** 63,4 MWh viraram 63.400 kWh. **A conversão está certa.**
   - **Parobé, energia, mar (2×):** veio por planilha e por e-mail. **Usar este** num deles; o outro fica guardado.
   - **Parobé, GLP, out:** veio escrito "a confirmar". Informe 3.105 kg e anexe a nota.
   - **Igrejinha, energia, ago:** 90% abaixo do normal, visível no gráfico. Corrija para 47.910 kWh ou aceite como estimativa.
   - **Recargas de refrigerante:** informe a ordem de serviço e o equipamento.
3. **Exportar:** "Pronta para a ESG Now". Clique em **Calcular emissões** e depois em **Baixar planilha**.
4. **Atualização:** **Importar atualização** com `demo/vale_sul_novembro.xlsx`. Entram novembro, o diesel de setembro que faltou e o GLP de outubro confirmado: 13 dados novos e 1 atualizado, sem duplicar.
5. **Perfis:** saia e entre como **marta**. Ela vê só Taquara e corrige o dado dela, mas não decide alertas.
6. **Outra empresa:** importe `demo/outra_empresa_exemplo.xlsx`. É outro layout (título em cima, colunas "Filial", "Competência", "Item" e "Consumo") e tem um tipo desconhecido ("Água"). O Ecorganiza propõe criar a "Distribuidora Exemplo B".

Para repetir a demonstração: na tela de entrada, **Apagar os dados de demonstração deste navegador**.

As emissões saem marcadas **demonstrativas**: os fatores oficiais de 2026 só saem com a ferramenta da FGV em fev/2027 (docs/mapa/03, P1). O cálculo só abre com todos os dados vencidos conferidos.

## Teste

Na raiz do repositório, rode `node prototipo/testes/teste_gabarito.js`. O teste faz o caminho todo: sistema vazio, importação do kit, gabarito de docs/mapa/02 §4, permissões por setor, as 10 pendências resolvidas como no painel, portão, cálculo, a planilha exportada lida de volta, a reimportação sem duplicar, a planilha de novembro e a segunda empresa.

## Onde mexer

| Quero... | Onde |
|---|---|
| Unidades, tipos por unidade, eventos, prazo | Tela **Empresa** |
| Pessoas, perfis e o que cada uma vê e edita | Tela **Pessoas e acessos** |
| Fatores oficiais | Tela **Fatores de emissão** (ou `dados/fatores.js` para o padrão) |
| Tipos de dado do catálogo, unidades aceitas, limites de desvio | `dados/catalogo_fontes.js` |
| Uma regra de conferência | `js/nucleo/regras.js` |
| As colunas da planilha exportada | `js/servicos/exportacao.js` (o arquivo .xlsx formatado sai de `js/servicos/planilha.js`) |

As camadas vão sempre no mesmo sentido: `telas → servicos → nucleo → dados`. O núcleo não toca na tela nem no navegador, por isso roda no teste do Node. Detalhes em docs/mapa/01 §9.

Terceiros: `vendor/xlsx.full.min.js` é o SheetJS Community Edition 0.20.3 (Apache 2.0); `fonts/` tem Epilogue e JetBrains Mono (SIL Open Font License).
