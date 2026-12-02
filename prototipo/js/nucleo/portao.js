// Portão do cálculo (docs/mapa/01 §7): o inventário só é calculado quando G1–G6 passam no período escolhido.
// G7 (versão congelada) fica no cálculo: a assinatura dos dados usados.
(function (E) {
  const M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras;
  const TITULO = {
    G1: "Completude: todo item esperado tem registro",
    G2: "Unicidade: nenhum item com mais de um registro ativo",
    G3: "Revisão: o registro de cada item está aprovado",
    G4: "Normalização: valores na unidade padrão da fonte",
    G5: "Evidência: comprovante obrigatório presente",
    G6: "Fatores: fator com fonte para cada fonte, mês e gás"
  };

  // Fator do mês; se não houver, o válido para o ano todo ("*"). Para gases, o fator precisa ser do mesmo gás.
  function fatorPara(fatores, fonte, periodo, gas) {
    const fs = fatores.filter(f => f.fonte === fonte && f.status !== "pendente" && f.valor != null && (!f.gas || !gas || f.gas === gas));
    return fs.find(f => f.periodo === periodo) || fs.find(f => f.periodo === "*") || null;
  }

  function verificar({ config, catalogo, registros, fatores, de, ate }) {
    const itens = M.itensEsperados(config, de, ate), porChave = {}, aprovados = [];
    const falhas = { G1: [], G2: [], G3: [], G4: [], G5: [], G6: [] };
    for (const r of registros.filter(R.ativo)) (porChave[r.chave] ||= []).push(r);
    const nome = it => `${M.unidade(config, it.unidade).nome} · ${M.fonte(catalogo, it.fonte).curto} · ${N.nomeMes(it.periodo)}`;

    for (const it of itens) {
      const rs = porChave[it.chave] || [], r = rs[0], f = M.fonte(catalogo, it.fonte);
      if (!rs.length) falhas.G1.push({ chave: it.chave, msg: `${nome(it)}: sem dado` });
      else if (rs.length > 1) falhas.G2.push({ id: r.id, msg: `${nome(it)}: ${rs.length} registros (${rs.map(x => x.id).join(", ")})` });
      else if (r.status !== "aprovado")
        falhas.G3.push({ id: r.id, msg: `${nome(it)}: ${r.alertas.filter(a => R.aberto(a, r)).map(a => `${a.regra} ${R.NOME[a.regra]}`).join(", ")}` });
      else if (r.valor_normalizado == null || r.unidade_normalizada !== f.unidade_padrao) falhas.G4.push({ id: r.id, msg: `${nome(it)}: sem valor padronizado` });
      else if (r.valor_normalizado > 0 && !r.evidencias.length && !(r.tipo_valor === "estimado" && r.decisoes.R09))
        falhas.G5.push({ id: r.id, msg: `${nome(it)}: sem comprovante` });
      else aprovados.push(r);
    }

    const semFator = {};
    for (const r of aprovados) {
      if (!M.fonte(catalogo, r.fonte).escopo || fatorPara(fatores, r.fonte, r.periodo, r.extras?.gas)) continue;   // escopo 0: fora do inventário
      const k = `${M.fonte(catalogo, r.fonte).nome}${r.extras?.gas ? " (" + r.extras.gas + ")" : ""}`;
      (semFator[k] ||= new Set()).add(r.periodo);
    }
    for (const [k, ps] of Object.entries(semFator)) falhas.G6.push({ msg: `Sem fator para ${k}: ${[...ps].sort().map(N.nomeMes).join(", ")}` });

    const criterios = Object.keys(TITULO).map(id => ({ id, titulo: TITULO[id], falhas: falhas[id], ok: !falhas[id].length }));
    return { de, ate, itens: itens.length, prontos: aprovados.length, aprovados, criterios,
      pendencias: criterios.reduce((n, c) => n + c.falhas.length, 0), ok: criterios.every(c => c.ok) };
  }

  E.nucleo.portao = { TITULO, fatorPara, verificar };
})(Ecorganiza);
