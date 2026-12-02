// Fatores de emissão versionados (docs/mapa/01 §8.1 e docs/mapa/03). O analista edita na tela Fatores;
// a edição fica salva no navegador e vale só para o cálculo, sem mexer nos registros.
// Convenção: tCO2e = atividade (na unidade padrão do tipo) × valor ÷ 1000
//   energia: kWh × tCO2/MWh ÷ 1000 · combustíveis: L, m³ ou kg × kgCO2/unidade ÷ 1000 · gases: kg × GWP ÷ 1000
// status: "oficial" → resultado sem marca · "demonstrativo" → resultado marcado DEMONSTRATIVO · "pendente" → bloqueia o portão (G6)
//         "fora_do_inventario" → o dado é coletado, mas não soma no total (gás fora da cesta de Quioto)
// Os oficiais de 2026 saem com a ferramenta da FGV de fev/2027 (docs 03, P1). Sem fonte conferida, o fator fica pendente.
(function (E) {
  // IPCC 2006 (via Regulamento UE 2018/2066, Anexo VI): diesel 74,1 tCO2/TJ e 43,0 TJ/Gg; GLP 63,1 tCO2/TJ e 47,3 TJ/Gg.
  const IPCC = "IPCC 2006, valores padrão (conferidos no Regulamento UE 2018/2066, Anexo VI)";
  const DIESEL_B15 = Math.round(74.1 * 43.0 / 1000 * 0.84 * 0.85 * 1000) / 1000;   // kgCO2/L: só a parcela fóssil (85%) do B15
  const GLP = Math.round(63.1 * 47.3 / 1000 * 1000) / 1000;                          // kgCO2/kg
  const PENDENTE = "Sem fonte conferida ainda: preencher com a ferramenta da FGV de fev/2027 (docs 03, P1)";
  const pendente = (fonte, unidade, gas) => ({ id: `F-${fonte}${gas ? "-" + gas : ""}`, fonte, gas, periodo: "*", valor: null, unidade, versao: "—", status: "pendente", origem: PENDENTE });
  const diesel = fonte => ({ id: `F-${fonte}`, fonte, periodo: "*", valor: DIESEL_B15, unidade: "kgCO2/L", versao: "demo-1", status: "demonstrativo",
    origem: `${IPCC} × densidade típica de 0,84 kg/L (premissa) × 85% de diesel fóssil no B15 (docs 03, P3). Sem CO2 biogênico, CH4 e N2O` });
  const glp = fonte => ({ id: `F-${fonte}`, fonte, periodo: "*", valor: GLP, unidade: "kgCO2/kg", versao: "demo-1", status: "demonstrativo",
    origem: `${IPCC}. Só CO2, sem CH4 e N2O` });
  const gas = g => g.quioto
    ? pendente("refrigerante_recarga", "GWP (AR5)", g.id)
    : { id: `F-refrigerante_recarga-${g.id}`, fonte: "refrigerante_recarga", gas: g.id, periodo: "*", valor: 0, unidade: "fora do total", versao: "—",
        status: "fora_do_inventario", origem: `${g.nota}. Coletado, mas fica fora do total; relato opcional à parte (FAQ do PBGHG, 75)` };

  E.dados.fatores = [
    { id: "F-eletricidade_comprada", fonte: "eletricidade_comprada", periodo: "*", valor: 0.0247, unidade: "tCO2/MWh", versao: "demo-1", status: "demonstrativo",
      origem: "Média jan–abr/2025 dos fatores médios mensais do SIN (MCTI). Não é o de 2026: o oficial é um fator por mês (docs 03, P2)" },
    diesel("diesel_frota"), diesel("diesel_gerador"),
    pendente("gasolina_frota", "kgCO2e/L"), pendente("etanol_frota", "kgCO2e/L"), pendente("gnv_frota", "kgCO2e/m³"),
    glp("glp_caldeira"), glp("glp_cozinha"),
    pendente("gas_natural", "kgCO2e/m³"),
    { id: "F-refrigerante_recarga-R-410A", fonte: "refrigerante_recarga", gas: "R-410A", periodo: "*", valor: 1923.5, unidade: "GWP (AR5)", versao: "demo-1", status: "demonstrativo",
      origem: "O PBGHG adota o AR5 (FAQ, pergunta 28); R-410A = 50% HFC-32 + 50% HFC-125 → 1.923,5 (tabela do CARB). Confirmar na ferramenta de fev/2027 (docs 03, P4)" },
    ...E.dados.gases.filter(g => g.id !== "R-410A").map(gas),
    pendente("residuos_organicos", "kgCO2e/kg"), pendente("residuos_reciclaveis", "kgCO2e/kg"), pendente("efluentes", "kgCO2e/m³")
  ];
})(Ecorganiza);
