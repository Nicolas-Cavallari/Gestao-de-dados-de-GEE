// Catálogo de tipos de dado da ESG Now: o mesmo para todos os clientes (docs/mapa/01 §3.1).
// Tipos do kit + a lista da equipe (gasolina, etanol, GNV, diesel de geradores, GLP de fogões, gás natural, resíduos,
// efluentes, gases refrigerantes). Cada empresa só usa os tipos que a planilha dela trouxe (ou que forem ligados na tela Empresa);
// um tipo que não existe aqui pode ser criado na importação (fica em config.tipos_extras).
// conversoes: só conversões exatas na mesma dimensão. palavras: como reconhecer o tipo num texto livre
// (sem acento, minúsculas; vence a palavra mais longa). escopo 0 = indicador ambiental fora do inventário de GEE.
Ecorganiza.dados.catalogo = [
  // Escopo 2: energia comprada
  { id: "eletricidade_comprada", nome: "Energia elétrica comprada", curto: "Energia elétrica", categoria: "Energia comprada", escopo: 2,
    unidade_padrao: "kWh", conversoes: { kWh: 1, MWh: 1000 }, aliases: ["Energia elétrica", "Energia", "Luz"],
    palavras: ["energia", "eletrica", "eletricidade", "luz", "kwh"], evidencia: "Fatura da distribuidora (mesma unidade, medidor e mês)",
    aceita_zero: false, desvio_max: 0.25 },

  // Escopo 1: combustão móvel (frota própria)
  { id: "diesel_frota", nome: "Diesel (frota própria)", curto: "Diesel frota", categoria: "Combustão móvel", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 }, aliases: ["Diesel frota"], palavras: ["diesel"],
    evidencia: "Relatório do cartão-frota, notas de abastecimento ou controle de tanque", aceita_zero: true, desvio_max: 0.25 },
  { id: "gasolina_frota", nome: "Gasolina (frota própria)", curto: "Gasolina frota", categoria: "Combustão móvel", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 }, aliases: ["Gasolina"], palavras: ["gasolina"],
    evidencia: "Relatório do cartão-frota ou notas de abastecimento", aceita_zero: true, desvio_max: 0.30 },
  { id: "etanol_frota", nome: "Etanol (frota própria)", curto: "Etanol frota", categoria: "Combustão móvel", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 }, aliases: ["Etanol"], palavras: ["etanol", "alcool"],
    evidencia: "Relatório do cartão-frota ou notas de abastecimento", aceita_zero: true, desvio_max: 0.30 },
  { id: "gnv_frota", nome: "GNV (frota própria)", curto: "GNV frota", categoria: "Combustão móvel", escopo: 1,
    unidade_padrao: "m³", conversoes: { "m³": 1 }, aliases: ["GNV"], palavras: ["gnv"],
    evidencia: "Relatório do cartão-frota ou notas de abastecimento", aceita_zero: true, desvio_max: 0.30 },

  // Escopo 1: combustão estacionária
  { id: "diesel_gerador", nome: "Diesel (geradores)", curto: "Diesel geradores", categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "L", conversoes: { L: 1, "m³": 1000 }, aliases: ["Diesel (gerador)", "Diesel gerador"], palavras: ["gerador", "geradores"],
    evidencia: "Nota de abastecimento ou controle de tanque", aceita_zero: true, desvio_max: 0.50 },
  { id: "glp_caldeira", nome: "GLP (caldeira)", curto: "GLP caldeira", categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 }, aliases: ["GLP caldeira"], palavras: ["glp", "gas liquefeito", "caldeira"],
    evidencia: "Nota fiscal de compra + controle de consumo/estoque", aceita_zero: true, desvio_max: 0.40 },
  { id: "glp_cozinha", nome: "GLP (fogões e refeitórios)", curto: "GLP fogões", categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 }, aliases: ["GLP fogões", "GLP refeitório"], palavras: ["fogao", "fogoes", "refeitorio", "cozinha"],
    evidencia: "Nota fiscal de compra dos botijões ou do abastecimento", aceita_zero: true, desvio_max: 0.40 },
  { id: "gas_natural", nome: "Gás natural (caldeira e equipamentos)", curto: "Gás natural", categoria: "Combustão estacionária", escopo: 1,
    unidade_padrao: "m³", conversoes: { "m³": 1, "mil m³": 1000 }, aliases: ["Gás natural"], palavras: ["gas natural"],
    evidencia: "Fatura da distribuidora de gás", aceita_zero: true, desvio_max: 0.40 },

  // Escopo 1: emissões fugitivas (todos os gases em kg)
  { id: "refrigerante_recarga", nome: "Gases refrigerantes (recarga)", curto: "Refrigerante", categoria: "Emissões fugitivas", escopo: 1,
    unidade_padrao: "kg", conversoes: { kg: 1, g: 0.001 }, aliases: ["Gás refrigerante R-410A (recarga)", "Gases refrigerantes", "Gás refrigerante", "Refrigerante"],
    palavras: ["refrigerante", "ar-condicionado", "ar condicionado", "recarga de gas", "r-410a", "r410a", "r-134a", "r-404a", "r-407c", "r-507a", "r-32", "r-22", "r-290", "r-600a"],
    campos_extras: ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"],
    evidencia: "Ordem de serviço (equipamento, gás, kg adicionados e recuperados)", aceita_zero: true, exige_os: true },

  // Escopo 3: resíduos e efluentes (relato opcional no Programa Brasileiro GHG Protocol)
  { id: "residuos_organicos", nome: "Resíduos orgânicos", curto: "Resíduos orgânicos", categoria: "Resíduos", escopo: 3,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 }, aliases: [], palavras: ["residuos organicos", "residuo organico", "organico", "compostagem"],
    evidencia: "Manifesto de transporte de resíduos (MTR) ou comprovante do coletor", aceita_zero: true, desvio_max: 0.40 },
  { id: "residuos_reciclaveis", nome: "Resíduos recicláveis e rejeitos", curto: "Recicláveis e rejeitos", categoria: "Resíduos", escopo: 3,
    unidade_padrao: "kg", conversoes: { kg: 1, t: 1000 }, aliases: ["Resíduos recicláveis", "Rejeitos"], palavras: ["reciclave", "rejeito", "aterro"],
    evidencia: "Manifesto de transporte de resíduos (MTR) ou comprovante do coletor", aceita_zero: true, desvio_max: 0.40 },
  { id: "efluentes", nome: "Efluentes e esgoto", curto: "Efluentes", categoria: "Efluentes (tratamento por terceiros; estação própria é Escopo 1)", escopo: 3,
    unidade_padrao: "m³", conversoes: { "m³": 1 }, aliases: ["Efluentes", "Esgoto"], palavras: ["efluente", "esgoto"],
    evidencia: "Fatura da concessionária ou laudo da estação de tratamento", aceita_zero: true, desvio_max: 0.40 }
];

// Gases aceitos (todos em kg). quioto: false = fora do inventário de GEE (relato opcional à parte; FAQ do PBGHG, 75).
Ecorganiza.dados.gases = [
  { id: "R-410A", quioto: true }, { id: "R-134a", quioto: true }, { id: "R-404A", quioto: true }, { id: "R-407C", quioto: true },
  { id: "R-32", quioto: true }, { id: "R-507A", quioto: true },
  { id: "R-22", quioto: false, nota: "HCFC: controlado pelo Protocolo de Montreal, não pelo de Quioto" },
  { id: "R-290", quioto: false, nota: "propano: hidrocarboneto, fora da cesta de Quioto" },
  { id: "R-600a", quioto: false, nota: "isobutano: hidrocarboneto, fora da cesta de Quioto" }
];
