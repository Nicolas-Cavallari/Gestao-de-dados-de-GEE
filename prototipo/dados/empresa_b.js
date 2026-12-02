// Segunda empresa (fictícia), só para provar que nada da Vale Sul está fixo no código (docs/mapa/01 §3.3).
// Outra estrutura: 2 unidades, sem caldeira nem frota, GLP em empilhadeira (móvel) e diesel em gerador (estacionária).
Ecorganiza.dados.empresas.push({
  empresa: { id: "distribuidora-b", nome: "Distribuidora Exemplo B (fictícia)", setor: "Distribuição" },
  inventario: { ano_base: 2026, periodo: ["2026-01", "2026-12"], abordagem: "Controle operacional", prazo_envio_dia: 5 },
  unidades: [
    { id: "ESC", nome: "Escritório central", tipo: "Escritório", aliases: [],
      fontes: ["eletricidade_comprada", "refrigerante_recarga"] },
    { id: "CD", nome: "Centro de distribuição", tipo: "Depósito", aliases: ["CD"],
      fontes: ["eletricidade_comprada", "glp_empilhadeira", "diesel_gerador"] }
  ],
  nao_aplicaveis: [
    { unidade: "CD", fonte: "diesel_frota", justificativa: "Transporte terceirizado: categoria de Escopo 3, fora do limite deste inventário" },
    { unidade: "ESC", fonte: "glp_caldeira", justificativa: "Escritório sem caldeira" }
  ],
  ativos: [],
  pessoas: [
    { id: "paulo", nome: "Paulo", area: "Facilities", ativo: true }
  ],
  responsabilidades: [
    { pessoa: "paulo", unidade: "*", fonte: "*", papel: "envia", de: "2026-01" }
  ],
  eventos: []
});
