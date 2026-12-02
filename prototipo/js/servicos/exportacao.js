// Exportações (docs/mapa/01 §5.3). O modelo de coleta e as pendências usam o MESMO formato que a importação lê:
// o cliente preenche, reimporta e cada linha atualiza o seu item. Cada perfil só exporta o que pode ver.
(function (E) {
  const M = E.nucleo.matriz, R = E.nucleo.regras, A = E.nucleo.acesso, S = () => E.servicos.estado;
  const EXTRAS = ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"];
  const TIPO = { medido: "Medido", estimado: "Estimado", zero_confirmado: "Zero confirmado" };
  const maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : "";
  const visivel = it => A.alcanca(S().usuario(), S().config(), it.unidade, it.fonte);

  function linhaDoModelo(cfg, item, reg, pendencia) {
    const cat = S().catalogo(), f = M.fonte(cat, item.fonte), resp = M.responsavel(cfg, item.unidade, item.fonte, item.periodo);
    const l = { chave: item.chave, unidade: M.unidade(cfg, item.unidade).nome, fonte: f.nome, periodo: item.periodo,
      quantidade: reg ? reg.valor_original : "", unidade_medida: reg ? reg.unidade_original : f.unidade_padrao,
      tipo_valor: reg ? TIPO[reg.tipo_valor] : "", evidencia: "", observacao: "", enviado_por: resp?.nome || "" };
    if (cfg.unidades.some(u => u.fontes.some(id => M.fonte(cat, id)?.campos_extras)))
      for (const c of EXTRAS) l[c] = f.campos_extras?.includes(c) ? (reg?.extras?.[c] ?? "") : "";
    if (pendencia !== undefined) l.pendencia = pendencia;
    return l;
  }

  // Modelo de coleta do mês: uma linha por item esperado, já preenchida pela configuração.
  const modeloDeColeta = periodo => { const cfg = S().config(); return M.itensEsperados(cfg, periodo, periodo).filter(visivel).map(it => linhaDoModelo(cfg, it)); };

  // Pendências no formato do modelo, com a coluna "pendencia" explicando o que falta.
  function modeloDePendencias() {
    const cfg = S().config(), linhas = S().avaliacao().faltantes.filter(visivel).map(f => linhaDoModelo(cfg, f, null, maiuscula(f.pedido)));
    for (const reg of S().registros().filter(r => (r.status === "com_alerta" || r.status === "aguardando_cliente") && visivel(r))) {
      const abertos = reg.alertas.filter(a => R.aberto(a, reg));
      if (abertos.some(a => a.regra === "R02")) continue;   // duplicidade: o analista escolhe o registro válido
      linhas.push(linhaDoModelo(cfg, reg, reg, maiuscula(abertos.map(a => a.pedido).filter(Boolean).join(" "))));
    }
    return linhas;
  }

  const nomes = r => ({ unidade: M.unidade(S().config(), r.unidade)?.nome, fonte: M.fonte(S().catalogo(), r.fonte)?.nome });

  const dadosValidados = () => S().registros().filter(r => r.status === "aprovado" && visivel(r)).map(r => ({
    chave: r.chave, ...nomes(r), periodo: r.periodo, valor: r.valor_normalizado, unidade_medida: r.unidade_normalizada,
    valor_original: r.valor_original, unidade_original: r.unidade_original, conversao: r.conversao || "", tipo_valor: TIPO[r.tipo_valor],
    nivel_evidencia: R.nivelEvidencia(r), comprovantes: r.evidencias.map(e => e.nome).join("; "),
    enviado_por: r.origem.remetente, canal: r.origem.canal, recebido_em: r.origem.recebido_em || "", registro: r.id, versao: r.versao }));

  const trilha = () => S().registros().filter(visivel).flatMap(r => r.historico.map(h => ({
    registro: r.id, ...nomes(r), periodo: r.periodo, em: h.em, por: h.por, acao: h.acao, de: h.de ?? "", para: h.para ?? "", motivo: h.motivo ?? "" })));

  const resultado = calc => calc.resultado.linhas.map(l => ({
    registro: l.id, ...nomes(l), periodo: l.periodo, escopo: l.escopo, atividade: l.atividade, unidade_atividade: l.unidade_atividade,
    fator: l.fator, fator_valor: l.fator_valor, fator_unidade: l.fator_unidade, fator_status: l.fator_status, tco2e: l.tco2e, formula: l.formula }));

  function planilha(linhas, aba) {
    const ws = XLSX.utils.json_to_sheet(linhas), cab = Object.keys(linhas[0] || {});
    ws["!cols"] = cab.map(c => ({ wch: Math.min(60, Math.max(c.length, ...linhas.map(l => String(l[c] ?? "").length)) + 2) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, aba);
    return wb;
  }
  const baixarPlanilha = (linhas, aba, arquivo) => XLSX.writeFile(planilha(linhas, aba), arquivo);
  function baixarJSON(obj, arquivo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    a.download = arquivo;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  E.servicos.exportacao = { modeloDeColeta, modeloDePendencias, dadosValidados, trilha, resultado, planilha, baixarPlanilha, baixarJSON, TIPO };
})(Ecorganiza);
