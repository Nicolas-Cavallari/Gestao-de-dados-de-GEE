// Pendências: o que falta ou está em dúvida, agrupado por quem precisa responder, com rascunho de e-mail.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, R = E.nucleo.regras, X = E.servicos.exportacao;

  E.telas.pendencias = {
    titulo: "Pendências",
    render(el) {
      const cfg = S.config(), u = S.usuario();
      if (!cfg) { el.innerHTML = C.vazio("Sem pendências", "Elas aparecem depois da primeira importação.", ""); return; }
      const itens = {};
      const juntar = (base, alertas, link) => { const it = (itens[base.chave] ||= { ...base, alertas: [], links: [] }); it.alertas.push(...alertas); it.links.push(link); };
      for (const f of S.avaliacao().faltantes) juntar(f, [f], `<a href="#enviar/${encodeURIComponent(f.chave)}">Enviar o dado</a>`);
      for (const r of S.registros().filter(x => x.status === "com_alerta" || x.status === "aguardando_cliente"))
        juntar(r, r.alertas.filter(a => R.aberto(a, r)), `<a href="#registro/${r.id}" class="mono">${r.id}</a>${r.status === "aguardando_cliente" ? C.selo("aguardando_cliente") : ""}`);
      const grupos = {};
      for (const it of Object.values(itens).filter(C.alcanca)) {
        const p = M.responsavel(cfg, it.unidade, it.fonte, it.periodo);
        (grupos[p?.id || "?"] ||= { pessoa: p, itens: [] }).itens.push(it);
      }
      const unicos = lista => [...new Map(lista.map(a => [a.regra + a.msg, a])).values()];
      const total = Object.values(grupos).reduce((n, g) => n + g.itens.length, 0);
      const grupo = g => {
        const lista = g.itens.sort((a, b) => a.periodo.localeCompare(b.periodo)).map(it => ({ ...it, nome: C.nomeItem(it), alertas: unicos(it.alertas) }));
        const mail = C.email(g.pessoa, lista.map(it => ({ nome: it.nome, pedidos: [...new Set(it.alertas.map(a => a.pedido).filter(Boolean))] })));
        return `<section class="painel grupo" aria-label="Pendências de ${C.esc(g.pessoa?.nome || "sem responsável")}">
          <header class="painel-topo"><h2>${C.esc(g.pessoa?.nome || "Sem responsável")} <span class="nota">${C.esc(g.pessoa?.setor || "cadastre em Pessoas e acessos")}</span></h2>
            <span class="contador">${lista.length}</span></header>
          <ul class="pendencias">${lista.map(it => `<li><div class="pend-topo">${C.itemHTML(it)}<span class="links">${it.links.join("")}</span></div>
            <ul class="alertas">${it.alertas.map(C.alertaHTML).join("")}</ul></li>`).join("")}</ul>
          ${u.papel !== "responsavel" ? `<details class="rascunho"><summary>Rascunho de e-mail para ${C.esc(g.pessoa?.nome || "o cliente")}</summary>
            <textarea readonly rows="12" aria-label="Rascunho de e-mail">${C.esc(mail)}</textarea></details>` : ""}
        </section>`;
      };
      el.innerHTML = `
        ${C.cabecalho("Pendências", u.papel === "responsavel" ? "O que falta ou está em dúvida nos seus dados." : "O que falta ou está em dúvida, agrupado por quem precisa responder.",
          total ? `<button class="btn" data-clique="planilha">Baixar planilha de pendências</button>` : "")}
        ${total ? `<p class="nota explica">A planilha tem uma linha por pendência, no formato do modelo do Ecorganiza. Quem responde preenche e a importação atualiza cada item, sem duplicar.</p>
          ${Object.values(grupos).map(grupo).join("")}`
          : C.vazio("Nada pendente", "Tudo o que venceu está aprovado. Os próximos meses aparecem quando passarem do prazo.", "")}`;
      el.onclick = e => {
        if (e.target.closest("[data-clique=planilha]")) X.baixarPlanilha(X.modeloDePendencias(), "Pendencias", `pendencias_${cfg.empresa.id}.xlsx`);
      };
    }
  };
})(Ecorganiza);
