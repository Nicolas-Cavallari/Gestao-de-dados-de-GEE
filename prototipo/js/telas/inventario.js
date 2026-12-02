// Inventário: portão G1–G7 e, só com ele aberto, o cálculo (decisão D5: nenhum número antes do portão).
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, P = E.nucleo.portao, K = E.nucleo.calculo, X = E.servicos.exportacao;
  const NOME_ESCOPO = { 1: "Escopo 1 · emissões diretas", 2: "Escopo 2 · energia comprada (localização)" };
  const t = x => N.fmt(x, 2);
  let periodo = null;

  function falhaHTML(fa) {
    const href = fa.id ? `#registro/${fa.id}` : fa.chave ? `#envio/${encodeURIComponent(fa.chave)}` : null;
    return `<li>${href ? `<a href="${href}">${C.esc(fa.msg)}</a>` : C.esc(fa.msg)}</li>`;
  }

  function resultadoHTML(calc, cfg, cat, fatores) {
    const r = calc.resultado, fontes = [...new Set(r.linhas.map(l => l.fonte))], porUF = {};
    for (const l of r.linhas) { const m = (porUF[l.unidade] ||= {}); m[l.fonte] = (m[l.fonte] || 0) + l.tco2e; }
    const maxMes = Math.max(...Object.values(r.porMes)) || 1, usados = fatores.filter(f => r.fatores.includes(f.id));
    return `<section class="card resultado">
      ${r.demonstrativo ? `<p class="demo"><strong>DEMONSTRATIVO</strong> · fatores de referência, não os oficiais de 2026 (saem com a ferramenta da FGV em fev/2027). Não usar como resultado do inventário.</p>` : ""}
      <h2>Inventário de ${N.nomeMes(calc.de)} a ${N.nomeMes(calc.ate)}: ${t(r.total)} tCO₂e</h2>
      <p class="sub">Calculado em ${C.dataHora(calc.em)} com ${r.linhas.length} registros aprovados. Versão dos dados e dos fatores gravada (G7).</p>
      <div class="kpis">${Object.entries(r.porEscopo).map(([e, x]) => `<div class="kpi"><span>${t(x)}</span>tCO₂e · ${NOME_ESCOPO[e] || "Escopo " + e}</div>`).join("")}</div>
      <h3>Por unidade e fonte (tCO₂e)</h3>
      <div class="rolagem"><table class="tabela">
        <thead><tr><th>Unidade</th>${fontes.map(f => `<th class="num">${C.esc(M.fonte(cat, f).curto)}</th>`).join("")}<th class="num">Total</th></tr></thead>
        <tbody>${Object.entries(porUF).map(([u, fs]) => `<tr><th>${C.esc(M.unidade(cfg, u).nome)}</th>${fontes.map(f => `<td class="num">${t(fs[f] || 0)}</td>`).join("")}<td class="num"><strong>${t(r.porUnidade[u])}</strong></td></tr>`).join("")}
          <tr class="total"><th>Total</th>${fontes.map(f => `<td class="num"><strong>${t(r.porFonte[f])}</strong></td>`).join("")}<td class="num"><strong>${t(r.total)}</strong></td></tr></tbody>
      </table></div>
      <h3>Por mês</h3>
      <div class="barras">${Object.keys(r.porMes).sort().map(p => `<div class="barra"><span>${N.nomeMes(p)}</span>
        <div class="trilho"><div style="width:${(r.porMes[p] / maxMes * 100).toFixed(1)}%"></div></div><span class="num">${t(r.porMes[p])}</span></div>`).join("")}</div>
      <h3>Fatores usados</h3>
      <div class="rolagem"><table class="tabela"><thead><tr><th>Fator</th><th class="num">Valor</th><th>Unidade</th><th>Origem</th><th>Situação</th></tr></thead><tbody>
        ${usados.map(f => `<tr><td>${C.esc(f.id)}</td><td class="num">${N.fmt(f.valor, 4)}</td><td>${C.esc(f.unidade)}</td><td><small>${C.esc(f.origem)}</small></td>
          <td>${f.status === "oficial" ? `<span class="badge st-aprovado">Oficial</span>` : `<span class="badge st-com_alerta">Demonstrativo</span>`}</td></tr>`).join("")}
      </tbody></table></div>
      <details><summary>Memória de cálculo (${r.linhas.length} linhas)</summary>
        <div class="rolagem"><table class="tabela"><thead><tr><th>Registro</th><th>Item</th><th>Fórmula</th></tr></thead><tbody>
          ${r.linhas.map(l => `<tr><td><a href="#registro/${l.id}">${l.id}</a></td><td>${C.esc(C.nomeItem(cfg, l))}</td><td>${C.esc(l.formula)}</td></tr>`).join("")}
        </tbody></table></div></details>
      <div class="acoes"><button data-clique="exportar">Exportar resultado (.xlsx)</button></div>
    </section>`;
  }

  E.telas.inventario = {
    titulo: "Inventário", perfis: ["analista"],
    render(el) {
      const cfg = S.config(), cat = E.dados.catalogo, fatores = E.dados.fatores, [ini, fim] = cfg.inventario.periodo;
      if (!periodo || periodo.empresa !== cfg.empresa.id) periodo = { empresa: cfg.empresa.id, de: ini, ate: M.ultimoMesVencido(cfg, S.hoje()) || ini };
      const v = P.verificar({ config: cfg, catalogo: cat, registros: S.registros(), fatores, de: periodo.de, ate: periodo.ate });
      const ass = K.assinatura(v.aprovados, fatores), ultimo = S.ultimoCalculo();
      const doPeriodo = ultimo && ultimo.de === v.de && ultimo.ate === v.ate ? ultimo : null;
      const emDia = Boolean(doPeriodo && v.ok && doPeriodo.assinatura === ass);
      const pct = v.itens ? Math.round(v.prontos / v.itens * 100) : 0, faixa = `${N.nomeMes(v.de)} a ${N.nomeMes(v.ate)}`;
      const g7 = !doPeriodo ? "gravada no momento do cálculo." : emDia ? `o cálculo de ${C.dataHora(doPeriodo.em)} está em dia.`
        : `os dados mudaram depois do cálculo de ${C.dataHora(doPeriodo.em)}; o resultado antigo foi escondido. Recalcule.`;
      el.innerHTML = `
        <section class="card">
          <div class="cabecalho"><h2>Portão do cálculo</h2>
            <div class="periodo"><label>De <input type="month" name="de" value="${v.de}" min="${ini}" max="${fim}"></label>
              <label>Até <input type="month" name="ate" value="${v.ate}" min="${ini}" max="${fim}"></label></div></div>
          <div class="portao ${v.ok ? "aberto" : "fechado"}">
            <p class="estado">${v.ok ? "🔓 Cálculo liberado" : "🔒 Cálculo bloqueado"} · ${faixa}${v.ok ? "" : ` · ${v.pendencias} ${v.pendencias === 1 ? "pendência" : "pendências"}`}</p>
            <div class="progresso" role="progressbar" aria-label="Itens prontos" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%"></div></div>
            <p>${v.prontos} de ${v.itens} itens prontos (${pct}%)</p>
          </div>
          <ul class="criterios">
            ${v.criterios.map(c => `<li class="${c.ok ? "ok" : "falha"}"><details${c.ok ? "" : " open"}>
              <summary><span class="marca">${c.ok ? "✓" : "✕"}</span><strong>${c.id}</strong> ${C.esc(c.titulo)}${c.ok ? "" : ` <span class="qtd">${c.falhas.length}</span>`}</summary>
              ${c.falhas.length ? `<ul>${c.falhas.map(falhaHTML).join("")}</ul>` : ""}</details></li>`).join("")}
            <li class="${!doPeriodo || emDia ? "ok" : "falha"}"><div class="g7"><span class="marca">${!doPeriodo || emDia ? "✓" : "!"}</span><strong>G7</strong> Versão congelada: ${C.esc(g7)}</div></li>
          </ul>
          ${v.ok ? `<button class="primario grande" data-clique="calcular">${doPeriodo ? "Recalcular" : "Calcular"} inventário</button>`
            : `<p class="nota">Nenhum número antes do portão (decisão D5). Clique nas pendências para resolver.</p>`}
        </section>
        ${emDia ? resultadoHTML(doPeriodo, cfg, cat, fatores) : ""}`;
      el.onchange = e => {
        if (!["de", "ate"].includes(e.target.name) || !e.target.value) return;
        periodo[e.target.name] = e.target.value;
        if (periodo.de > periodo.ate) periodo[e.target.name === "de" ? "ate" : "de"] = e.target.value;
        E.app.atualizar();
      };
      el.onclick = e => {
        const b = e.target.closest("[data-clique]");
        if (!b) return;
        if (b.dataset.clique === "calcular") {
          S.salvarCalculo({ em: new Date().toISOString(), de: v.de, ate: v.ate, assinatura: ass, resultado: K.calcular({ catalogo: cat, fatores, aprovados: v.aprovados }) });
          E.app.aviso("Inventário calculado com a versão atual dos dados e dos fatores.");
          E.app.atualizar();
        }
        if (b.dataset.clique === "exportar") X.baixarPlanilha(X.resultado(doPeriodo), "Inventario", `inventario_${cfg.empresa.id}_${v.de}_${v.ate}.xlsx`);
      };
    }
  };
})(Ecorganiza);
