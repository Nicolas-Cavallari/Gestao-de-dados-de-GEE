// Catálogo de fontes da ESG Now: o mesmo para todos os clientes (docs/mapa/01 §3.1).
// Cada empresa só escolhe, na configuração, quais destas fontes se aplicam a cada unidade.
// conversoes: só conversões exatas na mesma dimensão (energia→energia, volume→volume, massa→massa).
// desvio_max: limite da regra R07 (decisão D4). exige_os: recarga > 0 precisa de ordem de serviço (R08).
Ecorganiza.dados.catalogo = [
  {
    id: "eletricidade_comprada", nome: "Energia elétrica comprada", curto: "Energia",
    categoria: "Energia adquirida", escopo: 2,
    unidade_padrao: "kWh", conversoes: { kWh: 1, MWh: 1000 },
    aliases: ["Energia elétrica", "Energia", "Luz"],
    evidencia: "Fatura da distribuidora (mesma unidade, medidor e mês)",
    aceita_zero: false, desvio_max: 0.25
  },
  {
    id: "diesel_frota", nome: "Diesel, frota própria", curto: "Diesel frota",
    categoria: "Combustão móvel", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 },
    aliases: ["Diesel (frota própria)", "Diesel frota"],
    evidencia: "Relatório do cartão-frota, notas de abastecimento ou controle de tanque",
    aceita_zero: true, desvio_max: 0.25
  },
  {
    id: "glp_caldeira", nome: "GLP, caldeira", curto: "GLP caldeira",
    categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 },
    aliases: ["GLP (caldeira)", "GLP caldeira"],
    evidencia: "Nota fiscal de compra + controle de consumo/estoque",
    aceita_zero: true, desvio_max: 0.40
  },
  {
    id: "refrigerante_recarga", nome: "Recarga de gás refrigerante", curto: "Refrigerante",
    categoria: "Emissões fugitivas", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, g: 0.001 },
    aliases: ["Gás refrigerante R-410A (recarga)", "Gás refrigerante", "Refrigerante"],
    campos_extras: ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"],
    evidencia: "Ordem de serviço (equipamento, gás, kg adicionados e recuperados)",
    aceita_zero: true, exige_os: true
  },
  {
    id: "glp_empilhadeira", nome: "GLP, empilhadeiras", curto: "GLP empilhadeira",
    categoria: "Combustão móvel (confirmar: P8)", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 },
    aliases: ["GLP (empilhadeira)"],
    evidencia: "Nota fiscal de compra dos cilindros",
    aceita_zero: true, desvio_max: 0.25
  },
  {
    id: "diesel_gerador", nome: "Diesel, gerador", curto: "Diesel gerador",
    categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 },
    aliases: ["Diesel (gerador)"],
    evidencia: "Nota de abastecimento ou controle de tanque",
    aceita_zero: true, desvio_max: 0.50
  }
];
