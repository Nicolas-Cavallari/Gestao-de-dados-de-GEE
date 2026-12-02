// Regras de validação R01–R16 (docs/mapa/01 §6). Funções puras: recebem o contexto e devolvem alertas.
// Alerta é pergunta, não sentença: nenhuma regra altera, apaga ou rejeita dado.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz;
  // bloqueia: só sai corrigindo o dado · alerta: o analista decide · info: só registra
  const SEV = { R01: "bloqueia", R02: "bloqueia", R03: "bloqueia", R04: "bloqueia", R05: "info", R06: "alerta", R07: "alerta",
    R08: "alerta", R09: "alerta", R10: "alerta", R11: "info", R12: "bloqueia", R13: "bloqueia", R14: "alerta", R15: "bloqueia", R16: "alerta" };
  // O nome de cada regra é o problema em palavras simples: é o título que a pessoa lê no painel e na planilha.
  const NOME = { R01: "Não veio", R02: "Veio duas vezes", R03: "Quantidade escrita em texto", R04: "Unidade de medida errada",
    R05: "Grafia da unidade", R06: "Unidade convertida", R07: "Fora do normal", R08: "Recarga sem ordem de serviço",
    R09: "Sem comprovante", R10: "Remetente fora do cadastro", R11: "Chegou depois do prazo", R12: "Mês fora do período",
    R13: "Nome não reconhecido", R14: "Tipo não previsto nesta unidade", R15: "Valor negativo", R16: "Veio zero" };
  const EXIGIDOS_R08 = { ordem_servico: "ordem de serviço", equipamento: "equipamento", gas: "tipo de gás" };

  const alerta = (regra, msg, extra = {}) => ({ regra, sev: SEV[regra], msg, ...extra });
  const ativo = r => r.status !== "rejeitado" && r.status !== "arquivado";
  const aberto = (a, reg) => a.sev === "bloqueia" || (a.sev === "alerta" && !reg.decisoes?.[a.regra]);
  const mediana = v => { const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const dataBR = d => d.split("-").reverse().join("/");
  const dias = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);
  const lista_e = itens => itens.length > 1 ? `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}` : itens[0];

  // Regras que olham só o registro (R03–R06, R08–R12, R14–R16).
  function doRegistro(reg, { config, catalogo, hoje }) {
    const f = M.fonte(catalogo, reg.fonte), u = M.unidade(config, reg.unidade), mes = N.nomeMes(reg.periodo), un = f.unidade_padrao;
    const n = N.normalizar(f, reg.valor_original, reg.unidade_original), lista = [];
    const [ini, fim] = config.inventario.periodo;

    if (reg.periodo < ini || reg.periodo > fim) lista.push(alerta("R12", `${mes} está fora do inventário (${N.nomeMes(ini)} a ${N.nomeMes(fim)}).`));
    else if (reg.periodo >= hoje.slice(0, 7)) lista.push(alerta("R12", `${mes} ainda não terminou.`));
    if (!u.fontes.includes(reg.fonte)) lista.push(alerta("R14", `${u.nome} não tinha ${f.nome} previsto. Equipamento novo ou engano?`));

    if (n.numero === null) lista.push(alerta("R03", String(reg.valor_original ?? "").trim()
      ? `Veio escrito “${reg.valor_original}”${n.motivo === "não é um número" ? "" : `, que ${n.motivo}`}.` : "A quantidade veio vazia."));
    else if (n.numero < 0) lista.push(alerta("R15", `Veio negativo: ${N.fmt(n.numero)}.`));

    if (!n.unidade.ok) lista.push(alerta("R04", `Veio em “${reg.unidade_original}”, que não serve para ${f.nome}. Use ${Object.keys(f.conversoes).join(" ou ")}.`));
    else {
      if (n.unidade.grafia) lista.push(alerta("R05", `“${reg.unidade_original}” virou “${n.unidade.canonica}”.`));
      if (n.unidade.conversao && n.valor !== null)
        lista.push(alerta("R06", `${N.fmt(n.numero)} ${n.unidade.canonica} viraram ${N.fmt(n.valor)} ${un}. Confira com a conta ou a nota.`));
    }
    if (n.valor === 0 && !f.aceita_zero) lista.push(alerta("R16", `Veio zero, e ${f.nome} costuma ter consumo todo mês.`));

    if (f.exige_os && n.valor > 0) {
      const faltam = Object.keys(EXIGIDOS_R08).filter(c => !String(reg.extras?.[c] ?? "").trim());
      if (faltam.length) lista.push(alerta("R08", `Recarga de ${N.fmt(n.valor)} kg sem ${lista_e(faltam.map(c => EXIGIDOS_R08[c]))}.`, { faltam }));
    }

    if (reg.tipo_valor === "estimado") lista.push(alerta("R09", "Valor estimado, sem conta ou nota que comprove.", { titulo: "Valor estimado" }));
    else if (n.valor > 0 && f.evidencia && !(reg.evidencias || []).length) lista.push(alerta("R09", `Falta o comprovante: ${f.evidencia.toLowerCase()}.`));

    const p = M.pessoa(config, reg.origem.enviado_por);
    if (!p && reg.origem.remetente)   // sem coluna de remetente na planilha não há o que conferir
      lista.push(alerta("R10", `“${reg.origem.remetente}” não está cadastrado como responsável.`));
    else if (p && !M.podeEnviar(config, p.id, reg.unidade, reg.fonte, reg.periodo))
      lista.push(alerta("R10", `${p.nome} não responde por ${f.curto} de ${u.nome} em ${mes}.`));

    const pz = M.prazo(config, reg.periodo), rec = reg.origem.recebido_em;
    if (rec && rec > pz) lista.push(alerta("R11", `Chegou em ${dataBR(rec)}, ${dias(M.fimDoMes(reg.periodo), rec)} dias após o fim do mês (prazo ${dataBR(pz)}).`));
    return lista;
  }

  // R07: compara com a mediana dos outros meses da série, fora os meses com evento de calendário.
  // Mediana, e não média: um valor errado (4.790 no meio de 47 mil) não contamina a referência.
  function desvio(reg, { config, catalogo }, serie) {
    const f = M.fonte(catalogo, reg.fonte), v = reg.valor_normalizado;
    if (!f.desvio_max || v == null) return null;
    const outros = Object.entries(serie).filter(([p]) => p !== reg.periodo && !M.eventoDoMes(config, reg.unidade, p)).map(([, x]) => x);
    if (outros.length < 3) return null;
    const ref = mediana(outros), d = ref ? (v - ref) / ref : 0;
    if (!ref || Math.abs(d) <= f.desvio_max) return null;
    const quanto = `${Math.abs(Math.round(d * 100))}% ${d < 0 ? "abaixo" : "acima"}`, un = f.unidade_padrao;
    const ev = M.eventoDoMes(config, reg.unidade, reg.periodo);
    if (ev) return { ...alerta("R07", `${quanto} do normal, explicado por “${ev.descricao}”.`), sev: "info", explicado: true };
    return alerta("R07", `${N.fmt(v)} ${un} está ${quanto} do normal dos outros meses (${N.fmt(Math.round(ref))} ${un}). O limite é ±${Math.round(f.desvio_max * 100)}%.`,
      { referencia: ref, desvio: d, titulo: `${quanto} do normal` });
  }

  // Avalia todos os registros da empresa: alertas por registro + itens faltando (R01) + duplicidades (R02).
  function avaliar(ctx) {
    const { config, catalogo, registros, hoje } = ctx, ativos = registros.filter(ativo), porChave = {}, series = {};
    for (const r of ativos) {
      (porChave[r.chave] ||= []).push(r);
      const s = (series[`${r.unidade}|${r.fonte}|${r.ativo}`] ||= {});
      if (r.valor_normalizado != null && !(r.periodo in s)) s[r.periodo] = r.valor_normalizado;
    }
    const porRegistro = {};
    for (const r of ativos) {
      const lista = doRegistro(r, ctx), d = desvio(r, ctx, series[`${r.unidade}|${r.fonte}|${r.ativo}`]);
      if (d) lista.push(d);
      const dup = porChave[r.chave];
      if (dup.length > 1) {
        const mesmo = new Set(dup.map(x => x.valor_normalizado)).size === 1;
        lista.push(alerta("R02", `${dup.length} registros para o mesmo mês (${dup.map(x => x.origem.canal).join(" e ")}). ${mesmo ? "Mesmo valor: provável reenvio." : "Valores diferentes."}`));
      }
      porRegistro[r.id] = lista;
    }
    const faltantes = M.itensEsperados(config).filter(it => !porChave[it.chave] && M.prazo(config, it.periodo) < hoje)
      .map(it => ({ ...it, ...alerta("R01", `Sem ${M.fonte(catalogo, it.fonte).nome} em ${N.nomeMes(it.periodo)}. O prazo era ${dataBR(M.prazo(config, it.periodo))}.`) }));
    return { porRegistro, faltantes };
  }

  // Situação do registro: aprovado só quando nenhum alerta está aberto (bloqueio resolvido ou alerta decidido).
  function status(reg, alertas) {
    if (!ativo(reg)) return reg.status;
    return alertas.some(a => aberto(a, reg)) ? "com_alerta" : "aprovado";
  }

  // Qualidade da evidência (escala A–E do guia §16.1), separada da situação do fluxo.
  function nivelEvidencia(reg) {
    const niveis = (reg.evidencias || []).map(e => e.nivel).sort();
    if (reg.tipo_valor === "estimado") return niveis.length ? "D" : "E";
    if (niveis.length) return niveis[0];
    return reg.valor_normalizado === 0 ? "—" : "E";
  }

  E.nucleo.regras = { SEV, NOME, avaliar, aberto, ativo, status, nivelEvidencia, mediana };
})(Ecorganiza);
