// Visão geral: quanto falta para o cálculo, o mapa do inventário (unidade × tipo × mês) e o que precisa de atenção.
// Cada perfil vê o seu recorte: o responsável só as linhas do seu setor.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, A = E.nucleo.acesso;

  // Situação de cada item esperado: o registro ativo manda; sem registro, faltando só depois do prazo.
  function situacoes(cfg) {
    const porChave = {}, hoje = S.hoje();
    for (const r of S.registros().filter(R.ativo)) (porChave[r.chave] ||= []).push(r);
    return it => {
      const rs = porChave[it.chave] || [];
      return { st: rs.length > 1 ? "duplicado" : rs.length ? rs[0].status : M.prazo(cfg, it.periodo) < hoje ? "faltando" : "esperado", reg: rs[0] };
    };
  }

  function mapaHTML(cfg, situacao) {
    const meses = M.meses(...cfg.inventario.periodo), cat = S.catalogo();
    const blocos = cfg.unidades.map(u => {
      const fontes = u.fontes.filter(f => C.alcanca({ unidade: u.id, fonte: f }));
      if (!fontes.length) return "";
      const linhas = fontes.map((f, i) => {
        const celulas = meses.map(p => {
          const it = { chave: M.chave(cfg.empresa.id, u.id, f, p), unidade: u.id, fonte: f, periodo: p }, { st, reg } = situacao(it);
          const dica = `${C.nomeItem(it)}: ${C.STATUS[st]}${reg ? `, ${N.fmt(reg.valor_original)} ${reg.unidade_original}` : ""}`;
          return `<td>${C.tile(st, reg ? `#registro/${reg.id}` : `#enviar/${encodeURIComponent(it.chave)}`, dica)}</td>`;
        }).join("");
        return `<tr>${i ? "" : `<th scope="rowgroup" rowspan="${fontes.length}" class="m-unidade">${C.esc(u.nome)}${u.tipo && u.tipo !== "Unidade" ? `<span>${C.esc(u.tipo)}</span>` : ""}</th>`}
          <th scope="row" class="m-tipo">${C.esc(M.fonte(cat, f).curto)}</th>${celulas}</tr>`;
      }).join("");
      return `<tbody>${linhas}</tbody>`;
    }).join("");
    return `<div class="rolagem"><table class="mapa">
      <caption class="sr">Situação de cada dado esperado por unidade, tipo e mês</caption>
      <thead><tr><th scope="col" class="m-unidade">Unidade</th><th scope="col" class="m-tipo">Tipo de dado</th>${meses.map(p => `<th scope="col">${N.MESES[+p.slice(5) - 1]}</th>`).join("")}</tr></thead>
      ${blocos}</table></div>
      <ul class="legenda">${["aprovado", "com_alerta", "duplicado", "aguardando_cliente", "faltando", "esperado"].map(s => `<li>${C.tile(s)}${C.STATUS[s]}</li>`).join("")}</ul>`;
  }

  function atencaoHTML(cfg) {
    const itens = [...S.avaliacao().faltantes.map(f => ({ it: f, href: `#enviar/${encodeURIComponent(f.chave)}`, a: f })),
      ...S.registros().filter(r => r.status === "com_alerta" || r.status === "aguardando_cliente")
        .map(r => ({ it: r, href: `#registro/${r.id}`, a: r.alertas.find(a => R.aberto(a, r)), st: r.status }))]
      .filter(x => C.alcanca(x.it)).filter((x, i, todos) => todos.findIndex(y => y.it.chave === x.it.chave) === i)   // duplicado: um item só
      .sort((a, b) => a.it.periodo.localeCompare(b.it.periodo));
    if (!itens.length) return `<p class="nota">Nada pendente: tudo o que venceu está aprovado.</p>`;
    return `<ul class="lista">${itens.slice(0, 7).map(x => `<li><a href="${x.href}" class="linha-link">${C.itemHTML(x.it)}
      <span class="motivo">${C.esc(R.NOME[x.a.regra])}${x.st === "aguardando_cliente" ? ", aguardando cliente" : ""}</span></a></li>`).join("")}</ul>
      ${itens.length > 7 ? `<p><a href="#pendencias">Ver as ${itens.length} pendências</a></p>` : ""}`;
  }

  // O que pessoas fizeram (importações, decisões, correções, comprovantes); as aprovações automáticas entram no resumo da importação.
  function atividadeHTML() {
    const acoes = S.registros().filter(C.alcanca).flatMap(r => r.historico.map(h => ({ ...h, r }))).filter(h => h.por !== "Sistema" && h.acao !== "recebido")
      .map(h => ({ em: h.em, href: `#registro/${h.r.id}`, texto: `<strong>${C.esc(h.por)}</strong> ${C.esc(h.acao)}: ${C.esc(C.nomeItem(h.r))}` }));
    const alertas = i => Object.entries(i.alertas || {}).filter(([k]) => R.SEV[k] !== "info").reduce((n, [, q]) => n + q, 0);
    const importacoes = C.pode("importar") ? S.importacoes().map(i => ({ em: i.em, href: "#importar",
      texto: `<strong>${C.esc(i.arquivo)}</strong> importado: ${i.linhas} linhas, ${i.criados + i.atualizados + i.complementados} registros${alertas(i) ? `, ${alertas(i)} alertas para decidir` : ""}` })) : [];
    const eventos = [...acoes, ...importacoes].sort((a, b) => b.em.localeCompare(a.em)).slice(0, 7);
    if (!eventos.length) return `<p class="nota">Nada ainda.</p>`;
    return `<ul class="lista atividade">${eventos.map(ev => `<li><a href="${ev.href}" class="linha-link"><span class="quando">${C.dataHora(ev.em)}</span><span>${ev.texto}</span></a></li>`).join("")}</ul>`;
  }

  E.telas.inicio = {
    titulo: "Visão geral",
    render(el) {
      const u = S.usuario(), cfg = S.config();
      if (!cfg) {
        el.innerHTML = C.vazio("Nenhuma empresa por aqui ainda",
          "Importe a planilha que o cliente mandou. O Ecorganiza encontra as unidades, os tipos de dado e quem envia cada um, e você confere antes de criar a empresa.",
          C.pode("criarEmpresa") ? `<a class="btn btn-primario" href="#importar">Importar planilha</a>` : `<p class="nota">Peça ao analista da ESG Now para importar a planilha da empresa.</p>`);
        return;
      }
      const situacao = situacoes(cfg), [ini] = cfg.inventario.periodo, vencido = M.ultimoMesVencido(cfg, S.hoje());
      const itens = vencido ? M.itensEsperados(cfg, ini, vencido).filter(C.alcanca) : [];
      const conta = {};
      for (const it of itens) { const { st } = situacao(it); conta[st] = (conta[st] || 0) + 1; }
      const prontos = conta.aprovado || 0, pct = itens.length ? Math.round(prontos / itens.length * 100) : 0;
      const responsavel = u.papel === "responsavel", escopo = responsavel ? A.resumo(cfg, S.catalogo(), u.pessoa) : [];
      const chip = (st, texto, n) => n ? `<a class="chip-st" href="${C.comQuery("dados", { s: st })}">${C.tile(st)}${n} ${texto}</a>` : "";
      el.innerHTML = `
        ${C.cabecalho(responsavel ? `Olá, ${C.esc(u.nome)}` : C.esc(cfg.empresa.nome),
          responsavel ? `Você responde por ${C.esc(escopo.join("; ") || "nenhum dado ainda")}.`
            : `Inventário de emissões de ${cfg.inventario.ano_base}. Os dados de cada mês chegam até o dia ${cfg.inventario.prazo_envio_dia} do mês seguinte.`,
          `${C.pode("importar") ? `<a class="btn" href="#importar">Importar planilha</a>` : ""}<a class="btn btn-primario" href="#enviar">Enviar dado</a>`)}
        <section class="progresso-geral" aria-labelledby="t-prog">
          <h2 id="t-prog" class="sr">Progresso</h2>
          <p class="prog-numero"><strong>${prontos}</strong> de ${itens.length} ${responsavel ? "dados seus" : "itens"} prontos para o cálculo</p>
          <div class="barra" role="progressbar" aria-label="Itens prontos" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
          <p class="prog-detalhe">De ${N.nomeMes(ini)} a ${N.nomeMes(vencido)}, os meses com prazo vencido.
            ${chip("com_alerta", "com alerta", (conta.com_alerta || 0) + (conta.duplicado || 0))}${chip("aguardando_cliente", "aguardando cliente", conta.aguardando_cliente)}${chip("faltando", "faltando", conta.faltando)}</p>
        </section>
        <section class="painel" aria-labelledby="t-mapa">
          <div class="painel-topo"><h2 id="t-mapa">Mapa do inventário</h2><p class="nota">Clique num quadrado para abrir o dado, ou o formulário se ele ainda não chegou.</p></div>
          ${mapaHTML(cfg, situacao)}
        </section>
        <div class="colunas">
          <section class="painel" aria-labelledby="t-atencao"><div class="painel-topo"><h2 id="t-atencao">Precisa de atenção</h2></div>${atencaoHTML(cfg)}</section>
          <section class="painel" aria-labelledby="t-ativ"><div class="painel-topo"><h2 id="t-ativ">Atividade recente</h2></div>${atividadeHTML()}</section>
        </div>`;
    }
  };
  E.telas.inicio.situacoes = situacoes;
})(Ecorganiza);
