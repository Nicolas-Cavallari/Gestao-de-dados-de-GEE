// Cálculo do inventário: tCO2e = atividade × fator ÷ 1000 (convenção de dados/fatores.js).
// Só é chamado com o portão aberto: todo registro aprovado tem fator.
(function (E) {
  const M = E.nucleo.matriz, N = E.nucleo.normalizacao, P = E.nucleo.portao;

  // Refrigerante: emissão = kg adicionados − kg recuperados (abordagem simplificada, decisão D13).
  const atividade = (r, f) => f.exige_os ? Math.max(0, r.valor_normalizado - (Number(r.extras?.kg_recuperados) || 0)) : r.valor_normalizado;

  function somar(linhas, campo) {
    const total = {};
    for (const l of linhas) total[l[campo]] = (total[l[campo]] || 0) + l.tco2e;
    return total;
  }

  // Indicadores fora do inventário (escopo 0) ficam organizados, mas não entram na conta.
  function calcular({ catalogo, fatores, aprovados }) {
    const linhas = aprovados.filter(r => M.fonte(catalogo, r.fonte).escopo).map(r => {
      const f = M.fonte(catalogo, r.fonte), fat = P.fatorPara(fatores, r.fonte, r.periodo, r.extras?.gas);
      const a = atividade(r, f), t = a * fat.valor / 1000, fora = fat.status === "fora_do_inventario";
      return { id: r.id, versao: r.versao, unidade: r.unidade, fonte: r.fonte, periodo: r.periodo, escopo: f.escopo,
        atividade: a, unidade_atividade: f.unidade_padrao, fator: fat.id, fator_valor: fat.valor, fator_unidade: fat.unidade,
        fator_status: fat.status, tco2e: t,
        formula: fora ? `${N.fmt(a)} ${f.unidade_padrao} de ${r.extras?.gas}: fora do total (gás fora da cesta de Quioto)`
          : `${N.fmt(a)} ${f.unidade_padrao} × ${N.fmt(fat.valor, 4)} ${fat.unidade} ÷ 1000 = ${N.fmt(t, 3)} tCO₂e` };
    });
    return { linhas, total: linhas.reduce((s, l) => s + l.tco2e, 0), porEscopo: somar(linhas, "escopo"), porUnidade: somar(linhas, "unidade"),
      porFonte: somar(linhas, "fonte"), porMes: somar(linhas, "periodo"),
      demonstrativo: linhas.some(l => l.fator_status === "demonstrativo"), fatores: [...new Set(linhas.map(l => l.fator))] };
  }

  // G7: impressão digital dos registros (versão) e fatores usados. Mudou qualquer um → o cálculo fica desatualizado.
  const assinatura = (aprovados, fatores) =>
    JSON.stringify([aprovados.map(r => `${r.id}@${r.versao}`).sort(), fatores.map(f => `${f.id}@${f.versao}`)]);

  E.nucleo.calculo = { calcular, assinatura };
})(Ecorganiza);
