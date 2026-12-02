// Fatores de emissão versionados (docs/mapa/01 §8.1 e docs/mapa/03).
// Convenção: tCO2e = atividade (na unidade padrão da fonte) × valor ÷ 1000
//   energia: kWh × tCO2/MWh ÷ 1000 · combustíveis: L ou kg × kgCO2/unidade ÷ 1000 · gases: kg × GWP ÷ 1000
// status: "oficial" → resultado sem marca · "demonstrativo" → resultado marcado DEMONSTRATIVO · "pendente" → bloqueia o portão (G6)
// TODOS abaixo são demonstrativos: os oficiais de 2026 saem com a ferramenta da FGV de fev/2027 (docs 03, P1).
// Para trocar: edite valor/origem/versao e mude status para "oficial". Os registros não mudam, só se recalcula.
(function (E) {
  // IPCC 2006, via Regulamento (UE) 2018/2066, Anexo VI: diesel 74,1 tCO2/TJ e 43,0 TJ/Gg; GLP 63,1 tCO2/TJ e 47,3 TJ/Gg.
  const IPCC = "IPCC 2006 (valores padrão, conferidos no Regulamento UE 2018/2066, Anexo VI)";
  const DIESEL_B15 = Math.round(74.1 * 43.0 / 1000 * 0.84 * 0.85 * 1000) / 1000;   // kgCO2/L: só a parcela fóssil (85%) do B15
  const GLP = Math.round(63.1 * 47.3 / 1000 * 1000) / 1000;                          // kgCO2/kg

  const diesel = fonte => ({
    id: `F-${fonte}-demo`, fonte, periodo: "*", valor: DIESEL_B15, unidade: "kgCO2/L", versao: "demo-1", status: "demonstrativo",
    origem: `${IPCC} × densidade típica de 0,84 kg/L (premissa) × 85% de diesel fóssil no B15 (docs 03, P3). Sem CO2 biogênico, CH4 e N2O`
  });
  const glp = fonte => ({
    id: `F-${fonte}-demo`, fonte, periodo: "*", valor: GLP, unidade: "kgCO2/kg", versao: "demo-1", status: "demonstrativo",
    origem: `${IPCC}. Só CO2, sem CH4 e N2O`
  });

  E.dados.fatores = [
    {
      id: "F-eletricidade-SIN-demo", fonte: "eletricidade_comprada", periodo: "*", valor: 0.0247, unidade: "tCO2/MWh", versao: "demo-1", status: "demonstrativo",
      origem: "Média jan–abr/2025 dos fatores médios mensais do SIN (MCTI). Não é o de 2026: o oficial é um fator por mês (docs 03, P2)"
    },
    diesel("diesel_frota"), diesel("diesel_gerador"),
    glp("glp_caldeira"), glp("glp_empilhadeira"),
    {
      id: "F-R-410A-AR5", fonte: "refrigerante_recarga", gas: "R-410A", periodo: "*", valor: 1923.5, unidade: "GWP (AR5)", versao: "demo-1", status: "demonstrativo",
      origem: "O PBGHG adota o AR5 (FAQ, pergunta 28); R-410A = 50% HFC-32 + 50% HFC-125 → 1.923,5 (tabela do CARB). Confirmar na ferramenta de fev/2027 (docs 03, P4)"
    }
  ];
})(Ecorganiza);
