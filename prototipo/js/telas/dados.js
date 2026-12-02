// Dados: a planilha organizada. Tudo o que chegou (e o que falta), por unidade, tipo e mês, com filtros na URL.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, X = E.servicos.exportacao;
  const SITUACOES = [["", "Todas as situações"], ["com_alerta", "Com alerta"], ["aguardando_cliente", "Aguardando cliente"], ["faltando", "Faltando"], ["aprovado", "Aprovados"], ["esperado", "A vencer"]];

  E.telas.dados = {
    titulo: "Dados",
    render(el) {
      const cfg = S.config();
      if (!cfg) { el.innerHTML = C.vazio("Sem dados ainda", "Os dados aparecem aqui depois da primeira importação.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const q = C.query(), situacao = E.telas.inicio.situacoes(cfg), cat = S.catalogo();
      const itens = M.itensEsperados(cfg).filter(C.alcanca);
      const tiposVistos = [...new Set(itens.map(it => it.fonte))];
      const busca = N.chaveTexto(q.q || "");
      const linhas = itens.map(it => ({ it, ...situacao(it) })).filter(({ it, st, reg }) =>
        (!q.u || it.unidade === q.u) && (!q.f || it.fonte === q.f) && (!q.m || it.periodo === q.m)
        && (!q.s || st === q.s || (q.s === "com_alerta" && st === "duplicado"))
        && (!busca || N.chaveTexto([C.nomeItem(it), reg?.id, reg?.origem.remetente, reg?.valor_original].join(" ")).includes(busca))
        && !(st === "esperado" && !q.s && !q.m));   // meses que ainda não venceram só aparecem quando pedidos
      const grupos = cfg.unidades.map(u => ({ u, ls: linhas.filter(l => l.it.unidade === u.id) })).filter(g => g.ls.length);
      const linha = ({ it, st, reg }) => `<tr>
        <td class="mes-col">${N.nomeMes(it.periodo)}</td>
        <td>${C.esc(M.fonte(cat, it.fonte).nome)}</td>
        <td class="num">${reg ? C.valor(reg.valor_original, reg.unidade_original) : "—"}</td>
        <td class="num">${reg?.valor_normalizado != null ? C.valor(reg.valor_normalizado, reg.unidade_normalizada) : "—"}</td>
        <td>${reg ? `<span class="nivel n-${R.nivelEvidencia(reg) === "—" ? "na" : R.nivelEvidencia(reg)}" title="Qualidade da evidência">${R.nivelEvidencia(reg)}</span>` : ""}</td>
        <td>${C.selo(st)}</td>
        <td class="quem">${C.esc(reg?.origem.remetente || "")}</td>
        <td>${reg ? `<a href="#registro/${reg.id}" class="mono">${reg.id}</a>` : `<a href="#enviar/${encodeURIComponent(it.chave)}">Enviar</a>`}</td></tr>`;
      el.innerHTML = `
        ${C.cabecalho("Dados", "Tudo o que chegou e o que falta, organizado por unidade, tipo e mês.",
          `<button class="btn" data-clique="exportar">Baixar dados validados</button><a class="btn btn-primario" href="#enviar">Adicionar dado</a>`)}
        <form class="filtros" data-acao="filtrar" role="search">
          <label class="campo">Unidade<select name="u">${C.opcoes([["", "Todas"], ...cfg.unidades.filter(u => itens.some(it => it.unidade === u.id)).map(u => [u.id, u.nome])], q.u)}</select></label>
          <label class="campo">Tipo de dado<select name="f">${C.opcoes([["", "Todos"], ...tiposVistos.map(f => [f, M.fonte(cat, f).curto])], q.f)}</select></label>
          <label class="campo">Mês<select name="m">${C.opcoes([["", "Todos"], ...M.meses(...cfg.inventario.periodo).map(p => [p, N.nomeMesLongo(p)])], q.m)}</select></label>
          <label class="campo">Situação<select name="s">${C.opcoes(SITUACOES, q.s)}</select></label>
          <label class="campo campo-busca">Buscar<input name="q" type="search" value="${C.esc(q.q || "")}" placeholder="registro, pessoa ou valor…" autocomplete="off"></label>
        </form>
        <p class="contagem" aria-live="polite">${linhas.length} ${linhas.length === 1 ? "item" : "itens"}</p>
        ${grupos.length ? `<div class="rolagem painel painel-tabela"><table class="tabela">
          <thead><tr><th scope="col">Mês</th><th scope="col">Tipo de dado</th><th scope="col" class="num">Como chegou</th><th scope="col" class="num">Padronizado</th>
            <th scope="col">Evidência</th><th scope="col">Situação</th><th scope="col">Enviado por</th><th scope="col"><span class="sr">Abrir</span></th></tr></thead>
          ${grupos.map(g => `<tbody><tr class="grupo"><th colspan="8" scope="rowgroup">${C.esc(g.u.nome)} <span>${g.ls.length} ${g.ls.length === 1 ? "item" : "itens"}</span></th></tr>${g.ls.map(linha).join("")}</tbody>`).join("")}
        </table></div>` : `<p class="vazio-curto">Nenhum item com esses filtros.</p>`}`;
      el.onchange = e => {
        if (!e.target.closest("[data-acao=filtrar]") || e.target.name === "q") return;
        E.app.ir(C.comQuery("dados", Object.fromEntries(new FormData(e.target.form))));
      };
      el.onsubmit = e => { e.preventDefault(); E.app.ir(C.comQuery("dados", Object.fromEntries(new FormData(e.target)))); };
      el.onclick = e => {
        if (!e.target.closest("[data-clique=exportar]")) return;
        const ls = X.dadosValidados();
        ls.length ? X.baixarPlanilha(ls, "Validados", `dados_validados_${cfg.empresa.id}.xlsx`) : E.app.aviso("Ainda não há dado aprovado para baixar.", "erro");
      };
    }
  };
})(Ecorganiza);
