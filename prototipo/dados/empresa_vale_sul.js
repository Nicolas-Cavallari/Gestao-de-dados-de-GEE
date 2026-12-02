// Configuração da Vale Sul Calçados (fictícia), docs/mapa/01 §3.2.
// Responsabilidades valem por período de referência (Jorge até set, Ana a partir de out: docs 02 §3.7).
Ecorganiza.dados.empresas.push({
  empresa: { id: "vale-sul", nome: "Vale Sul Calçados", setor: "Calçados" },
  inventario: { ano_base: 2026, periodo: ["2026-01", "2026-12"], abordagem: "Controle operacional", prazo_envio_dia: 10 },
  unidades: [
    { id: "TAQ", nome: "Taquara", tipo: "Fábrica (matriz)", aliases: ["Taquara (matriz)"],
      fontes: ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] },
    { id: "PAR", nome: "Parobé", tipo: "Fábrica", aliases: [],
      fontes: ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] },
    { id: "IGR", nome: "Igrejinha", tipo: "Fábrica", aliases: [],
      fontes: ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"] }
  ],
  nao_aplicaveis: [],
  ativos: [
    { id: "PAR-AC-EXP", unidade: "PAR", tipo: "Ar-condicionado", local: "Expedição", gas: "R-410A", sob_controle_operacional: true }
  ],
  pessoas: [
    { id: "marta", nome: "Marta", area: "Financeiro", ativo: true },
    { id: "carla", nome: "Carla", area: "Qualidade", ativo: true },
    { id: "jorge", nome: "Jorge", area: "Manutenção", ativo: false },
    { id: "ana", nome: "Ana", area: "Manutenção", ativo: true },
    { id: "roberto", nome: "Roberto", area: "Diretoria industrial", ativo: true }
  ],
  responsabilidades: [
    { pessoa: "marta", unidade: "TAQ", fonte: "*", papel: "envia", de: "2026-01" },
    { pessoa: "carla", unidade: "PAR", fonte: "*", papel: "envia", de: "2026-01" },
    { pessoa: "jorge", unidade: "IGR", fonte: "*", papel: "envia", de: "2026-01", ate: "2026-09" },
    { pessoa: "ana", unidade: "IGR", fonte: "*", papel: "envia", de: "2026-10" },
    { pessoa: "roberto", unidade: "*", fonte: "*", papel: "escalonamento", de: "2026-01" }
  ],
  eventos: [
    { unidades: "*", de: "2026-01-01", ate: "2026-01-19", descricao: "Férias coletivas" }
  ]
});
