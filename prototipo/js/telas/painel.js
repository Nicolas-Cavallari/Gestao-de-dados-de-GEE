// Painel: grade unidade × mês × fonte (cor e símbolo = situação) e pendências por responsável, com rascunho de e-mail.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras;
  let filtro = "";

  E.telas.painel = {
    titulo: "Painel", perfis: ["analista", "cliente"],
    render(el) {
      const cfg = S.config(), cat = E.dados.catalogo, hoje = S.hoje(), av = S.avaliacao(), regs = S.registros(), porChave = {};
      if (!M.unidade(cfg, filtro)) filtro = "";
      for (const r of regs.filter(R.ativo)) (porChave[r.chave] ||= []).push(r);
      const situacao = it => {
        const rs = porChave[it.chave] || [];
        return rs.length > 1 ? "duplicado" : rs.length ? rs[0].status : M.prazo(cfg, it.periodo) < hoje ? "faltando" : "esperado";
      };
      const [ini, fim] = cfg.inventario.periodo, meses = M.meses(ini, fim), vencido = M.ultimoMesVencido(cfg, hoje);
      const conta = {};
      if (vencido) for (const it of M.itensEsperados(cfg, ini, vencido)) { const s = situacao(it); conta[s] = (conta[s] || 0) + 1; }
      const total = Object.values(conta).reduce((a, b) => a + b, 0);

      const celula = it => {
        const s = situacao(it), r = (porChave[it.chave] || [])[0];
        const dica = [C.nomeItem(cfg, it), C.STATUS[s],
          r && `${N.fmt(r.valor_original)} ${r.unidade_original}${r.conversao ? ` → ${N.fmt(r.valor_normalizado)} ${r.unidade_normalizada}` : ""}`,
          r && r.alertas.filter(a => R.aberto(a, r)).map(a => `${a.regra} ${R.NOME[a.regra]}`).join(", ")].filter(Boolean).join(" · ");
        return `<td><a class="cel st-${s}" href="${r ? `#registro/${r.id}` : `#envio/${encodeURIComponent(it.chave)}`}" title="${C.esc(dica)}" aria-label="${C.esc(dica)}">${C.ICONE[s]}</a></td>`;
      };
      const grade = cfg.unidades.filter(u => !filtro || u.id === filtro).map(u => u.fontes.map((id, i) => `<tr>
        ${i ? "" : `<th rowspan="${u.fontes.length}" class="un" scope="rowgroup">${C.esc(u.nome)}</th>`}<td class="fonte">${C.esc(M.fonte(cat, id).curto)}</td>
        ${meses.map(p => celula({ chave: M.chave(cfg.empresa.id, u.id, id, p), unidade: u.id, fonte: id, periodo: p })).join("")}</tr>`).join("")).join("");

      // Pendências: junta por item (um duplicado tem 2 registros) e agrupa por quem deve responder
      const itens = {};
      const juntar = (base, alertas, link) => { const it = (itens[base.chave] ||= { ...base, alertas: [], links: [] }); it.alertas.push(...alertas); it.links.push(link); };
      for (const f of av.faltantes) juntar(f, [f], `<a href="#envio/${encodeURIComponent(f.chave)}">enviar</a>`);
      for (const r of regs.filter(x => x.status === "com_alerta" || x.status === "aguardando_cliente"))
        juntar(r, r.alertas.filter(a => R.aberto(a, r)), `<a href="#registro/${r.id}">${r.id}</a>${r.status === "aguardando_cliente" ? " " + C.badge(r.status) : ""}`);
      const grupos = {};
      for (const it of Object.values(itens)) {
        if (filtro && it.unidade !== filtro) continue;
        const p = M.responsavel(cfg, it.unidade, it.fonte, it.periodo);
        (grupos[p?.id || "?"] ||= { pessoa: p, itens: [] }).itens.push(it);
      }
      const unicos = lista => [...new Map(lista.map(a => [a.regra + a.msg, a])).values()];
      const grupoHTML = g => {
        const lista = g.itens.sort((a, b) => a.periodo.localeCompare(b.periodo)).map(it => ({ ...it, nome: C.nomeItem(cfg, it), alertas: unicos(it.alertas) }));
        const mail = C.email(g.pessoa, lista.map(it => ({ nome: it.nome, pedidos: [...new Set(it.alertas.map(a => a.pedido).filter(Boolean))] })));
        return `<section class="card grupo">
          <header><h3>${C.esc(g.pessoa?.nome || "Sem responsável")} <small>${C.esc(g.pessoa?.area || "cadastrar na configuração")}</small></h3><span class="qtd">${lista.length}</span></header>
          <ul class="pendencias">${lista.map(it => `<li><div class="item"><strong>${C.esc(it.nome)}</strong> ${it.links.join(" · ")}</div>
            <ul class="alertas">${it.alertas.map(C.alertaHTML).join("")}</ul></li>`).join("")}</ul>
          <details><summary>Rascunho de e-mail para ${C.esc(g.pessoa?.nome || "o cliente")}</summary><textarea readonly rows="12" aria-label="Rascunho de e-mail">${C.esc(mail)}</textarea></details>
        </section>`;
      };
      const kpi = (n, texto, st) => `<div class="kpi${st ? " st-" + st : ""}"><span>${n || 0}</span>${texto}</div>`;

      el.innerHTML = `
        <div class="kpis">
          ${kpi(total, `itens esperados até ${N.nomeMes(vencido)}`)}${kpi(conta.aprovado, "aprovados", "aprovado")}
          ${kpi((conta.com_alerta || 0) + (conta.duplicado || 0), "com alerta", "com_alerta")}${kpi(conta.aguardando_cliente, "aguardando cliente", "aguardando_cliente")}
          ${kpi(conta.faltando, "faltando", "faltando")}
        </div>
        <section class="card">
          <div class="cabecalho"><h2>Unidade × mês × fonte</h2>
            <label>Unidade <select data-filtro>${C.opcoes([["", "Todas"], ...cfg.unidades.map(u => [u.id, u.nome])], filtro)}</select></label></div>
          <div class="rolagem"><table class="grade">
            <thead><tr><th scope="col">Unidade</th><th scope="col">Fonte</th>${meses.map(p => `<th scope="col">${N.MESES[Number(p.slice(5)) - 1]}</th>`).join("")}</tr></thead>
            <tbody>${grade}</tbody>
          </table></div>
          <ul class="legenda">${["aprovado", "com_alerta", "duplicado", "aguardando_cliente", "faltando", "esperado"]
            .map(s => `<li><span class="cel st-${s}" aria-hidden="true">${C.ICONE[s]}</span>${C.STATUS[s]}</li>`).join("")}</ul>
          <p class="nota">Clique numa célula para abrir o registro (ou o formulário, se o dado ainda não chegou).</p>
        </section>
        <h2 class="secao">Pendências por responsável</h2>
        ${Object.values(grupos).map(grupoHTML).join("") || `<section class="card"><p>Nenhuma pendência${filtro ? " nesta unidade" : ""}: tudo em dia.</p></section>`}`;
      el.onchange = e => { if (e.target.matches("[data-filtro]")) { filtro = e.target.value; E.app.atualizar(); } };
    }
  };
})(Ecorganiza);
