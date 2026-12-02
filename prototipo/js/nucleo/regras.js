// Regras de validação R01–R16 (docs/mapa/01 §6). Funções puras: recebem o contexto e devolvem alertas.
// Alerta é pergunta, não sentença: nenhuma regra altera, apaga ou rejeita dado.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz;
  // bloqueia: só sai corrigindo o dado · alerta: o analista decide com justificativa · info: só registra
  const SEV = { R01: "bloqueia", R02: "bloqueia", R03: "bloqueia", R04: "bloqueia", R05: "info", R06: "alerta", R07: "alerta",
    R08: "alerta", R09: "alerta", R10: "alerta", R11: "info", R12: "bloqueia", R13: "bloqueia", R14: "alerta", R15: "bloqueia", R16: "alerta" };
  const NOME = { R01: "Completude", R02: "Duplicidade", R03: "Quantidade não numérica", R04: "Unidade incompatível",
    R05: "Grafia da unidade", R06: "Conversão de unidade", R07: "Desvio do histórico", R08: "Recarga sem ordem de serviço",
    R09: "Estimado ou sem comprovante", R10: "Remetente fora da responsabilidade", R11: "Fora do prazo", R12: "Período inválido",
    R13: "Nome não reconhecido", R14: "Fonte não aplicável", R15: "Valor negativo", R16: "Zero onde não se espera" };
  const EXIGIDOS_R08 = { ordem_servico: "ordem de serviço", equipamento: "equipamento", gas: "tipo de gás" };

  // msg: para o analista, com o porquê · pedido: o que perguntar ao cliente (vira e-mail e planilha de pendências)
  const alerta = (regra, msg, pedido = "", extra = {}) => ({ regra, sev: SEV[regra], msg, pedido, ...extra });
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

    if (reg.periodo < ini || reg.periodo > fim)
      lista.push(alerta("R12", `${mes} está fora do inventário (${N.nomeMes(ini)} a ${N.nomeMes(fim)})`, `o mês ${mes} está fora do período do inventário. Confira o mês de referência.`));
    else if (reg.periodo >= hoje.slice(0, 7))
      lista.push(alerta("R12", `${mes} ainda não terminou`, `o mês ${mes} ainda não terminou. Confira o mês de referência.`));
    if (!u.fontes.includes(reg.fonte))
      lista.push(alerta("R14", `${f.nome} não está configurada para ${u.nome}`, `recebemos ${f.nome} para ${u.nome}, o que não estava previsto. É um equipamento novo ou houve engano?`));

    if (n.numero === null)
      lista.push(alerta("R03", `Quantidade “${reg.valor_original}” ${n.motivo}`, `a quantidade veio como “${reg.valor_original}”. Envie o valor definitivo.`));
    else if (n.numero < 0)
      lista.push(alerta("R15", `Quantidade negativa (${N.fmt(n.numero)})`, "a quantidade veio negativa. Confira o valor."));

    if (!n.unidade.ok)
      lista.push(alerta("R04", `Unidade “${reg.unidade_original}” não é aceita para ${f.nome} (aceitas: ${Object.keys(f.conversoes).join(", ")})`,
        `a unidade “${reg.unidade_original}” não serve para ${f.nome}. Informe em ${un}.`));
    else {
      if (n.unidade.grafia) lista.push(alerta("R05", `Unidade “${reg.unidade_original}” padronizada para “${n.unidade.canonica}”`));
      if (n.unidade.conversao && n.valor !== null)
        lista.push(alerta("R06", `Convertido de ${N.fmt(n.numero)} ${n.unidade.canonica} para ${N.fmt(n.valor)} ${un} (${n.regra}). Conferir com o comprovante`,
          `o valor veio em ${n.unidade.canonica} (${N.fmt(n.numero)}) e foi convertido para ${N.fmt(n.valor)} ${un}. Confirme com a fatura ou nota.`));
    }
    if (n.valor === 0 && !f.aceita_zero)
      lista.push(alerta("R16", `Zero em ${f.nome}, que normalmente não fica zerada`, "o valor veio zerado. Confirme se não houve mesmo consumo no mês."));

    if (f.exige_os && n.valor > 0) {
      const faltam = Object.keys(EXIGIDOS_R08).filter(c => !String(reg.extras?.[c] ?? "").trim());
      if (faltam.length) lista.push(alerta("R08", `Recarga de ${N.fmt(n.valor)} kg sem ${lista_e(faltam.map(c => EXIGIDOS_R08[c]))}. Nunca rejeitar sem investigar`,
        `houve recarga de ${N.fmt(n.valor)} kg${reg.extras?.gas ? " de " + reg.extras.gas : ""}. Envie a ordem de serviço, o equipamento e o tipo de gás (e os kg recuperados, se houver).`));
    }

    if (reg.tipo_valor === "estimado")
      lista.push(alerta("R09", "Valor estimado, não medido (evidência D/E). Só aprovar com comprovante ou com o método de estimativa registrado",
        "o valor foi informado como estimado. Envie a fatura (ou a 2ª via) para usarmos o valor medido."));
    else if (n.valor > 0 && f.evidencia && !(reg.evidencias || []).length)
      lista.push(alerta("R09", `Sem comprovante: ${f.evidencia}`, `falta o comprovante (${f.evidencia.toLowerCase()}).`));

    const p = M.pessoa(config, reg.origem.enviado_por);
    if (!p && reg.origem.remetente)   // sem coluna de remetente na planilha não há o que conferir
      lista.push(alerta("R10", `Remetente “${reg.origem.remetente}” não está cadastrado`, "o envio veio de alguém que não está cadastrado. Confirme quem responde por esse dado."));
    else if (p && !M.podeEnviar(config, p.id, reg.unidade, reg.fonte, reg.periodo))
      lista.push(alerta("R10", `${p.nome} não responde por ${f.curto} de ${u.nome} em ${mes}`, `o envio veio de ${p.nome}, que não consta como responsável. Confirme quem responde por esse dado.`));

    const pz = M.prazo(config, reg.periodo), rec = reg.origem.recebido_em;
    if (rec && rec > pz)
      lista.push(alerta("R11", `Recebido em ${dataBR(rec)}, ${dias(M.fimDoMes(reg.periodo), rec)} dias após o fim do mês (prazo ${dataBR(pz)})`));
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
    if (ev) return { ...alerta("R07", `${quanto} da mediana, explicado pelo evento “${ev.descricao}”`), sev: "info", explicado: true };
    return alerta("R07", `${N.fmt(v)} ${un} está ${quanto} da mediana dos outros meses (${N.fmt(Math.round(ref))} ${un}). Limite: ±${Math.round(f.desvio_max * 100)}%`,
      `o valor de ${N.fmt(v)} ${un} está ${quanto} do normal dos outros meses. Confira no comprovante se é isso mesmo.`, { referencia: ref, desvio: d });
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
        lista.push(alerta("R02", `${dup.length} registros para o mesmo item (${dup.map(x => `${x.id} por ${x.origem.canal}`).join(" e ")}). ${mesmo ? "Mesmo valor: provável reenvio" : "Valores diferentes: conflito"}`,
          mesmo ? "recebemos o mesmo dado duas vezes, por canais diferentes. Confirme qual envio vale." : "recebemos valores diferentes para o mesmo mês. Confirme qual é o correto."));
      }
      porRegistro[r.id] = lista;
    }
    const faltantes = M.itensEsperados(config).filter(it => !porChave[it.chave] && M.prazo(config, it.periodo) < hoje)
      .map(it => ({ ...it, ...alerta("R01", `Sem dado de ${M.fonte(catalogo, it.fonte).nome} em ${N.nomeMes(it.periodo)} (prazo ${dataBR(M.prazo(config, it.periodo))})`,
        "não recebemos esse dado. Envie o valor ou, se não houve consumo, informe zero.") }));
    return { porRegistro, faltantes };
  }

  // Situação do registro: aprovado só quando nenhum alerta está aberto (bloqueio resolvido ou alerta decidido).
  function status(reg, alertas) {
    if (!ativo(reg)) return reg.status;
    if (alertas.some(a => aberto(a, reg))) return reg.aguardando ? "aguardando_cliente" : "com_alerta";
    return "aprovado";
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
