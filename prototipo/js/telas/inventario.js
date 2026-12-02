// Inventário: o portão G1–G7 e, só com ele aberto, o cálculo (decisão D5: nenhum número antes do portão).
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, P = E.nucleo.portao, K = E.nucleo.calculo, X = E.servicos.exportacao;
  const NOME_ESCOPO = { 1: "Escopo 1, emissões diretas", 2: "Escopo 2, energia comprada", 3: "Escopo 3, cadeia de valor" };
  const SITUACAO_FATOR = { oficial: "Oficial", demonstrativo: "Demonstrativo", pendente: "Pendente", fora_do_inventario: "Fora do total" };
  const t = x => N.fmt(x, 2);
  let periodo = null;

  const falhaHTML = fa => {
    const href = fa.id ? `#registro/${fa.id}` : fa.chave ? `#enviar/${encodeURIComponent(fa.chave)}` : null;
    return `<li>${href ? `<a href="${href}">${C.esc(fa.msg)}</a>` : C.esc(fa.msg)}</li>`;
  };

  function resultadoHTML(calc, cfg, fatores) {
    const r = calc.resultado, cat = S.catalogo(), fontes = [...new Set(r.linhas.map(l => l.fonte))], porUF = {};
    for (const l of r.linhas) { const m = (porUF[l.unidade] ||= {}); m[l.fonte] = (m[l.fonte] || 0) + l.tco2e; }
    const maxMes = Math.max(...Object.values(r.porMes), 0) || 1, usados = fatores.filter(f => r.fatores.includes(f.id));
    return `<section class="painel resultado">
      ${r.demonstrativo ? `<p class="faixa-demo"><strong>Demonstrativo.</strong> Fatores de referência, não os oficiais de ${cfg.inventario.ano_base}, que saem com a ferramenta da FGV. Não use como resultado do inventário.</p>` : ""}
      <h2 class="total">${t(r.total)}&nbsp;tCO₂e <span>de ${N.nomeMes(calc.de)} a ${N.nomeMes(calc.ate)}</span></h2>
      <p class="nota">Calculado em ${C.dataHora(calc.em)} com ${r.linhas.length} registros aprovados. A versão dos dados e dos fatores ficou gravada.</p>
      <ul class="escopos">${Object.entries(r.porEscopo).map(([e, x]) => `<li><span class="num">${t(x)}&nbsp;tCO₂e</span>${NOME_ESCOPO[e] || "Escopo " + e}</li>`).join("")}</ul>
      <h3>Por unidade e tipo de dado (tCO₂e)</h3>
      <div class="rolagem"><table class="tabela">
        <thead><tr><th scope="col">Unidade</th>${fontes.map(f => `<th scope="col" class="num">${C.esc(M.fonte(cat, f).curto)}</th>`).join("")}<th scope="col" class="num">Total</th></tr></thead>
        <tbody>${Object.entries(porUF).map(([u, fs]) => `<tr><th scope="row">${C.esc(M.unidade(cfg, u).nome)}</th>${fontes.map(f => `<td class="num">${t(fs[f] || 0)}</td>`).join("")}<td class="num"><strong>${t(r.porUnidade[u])}</strong></td></tr>`).join("")}
          <tr class="total-linha"><th scope="row">Total</th>${fontes.map(f => `<td class="num"><strong>${t(r.porFonte[f])}</strong></td>`).join("")}<td class="num"><strong>${t(r.total)}</strong></td></tr></tbody>
      </table></div>
      <h3>Por mês</h3>
      <div class="barras">${Object.keys(r.porMes).sort().map(p => `<div class="barra-mes"><span>${N.nomeMes(p)}</span>
        <span class="trilho"><span style="width:${(r.porMes[p] / maxMes * 100).toFixed(1)}%"></span></span><span class="num">${t(r.porMes[p])}</span></div>`).join("")}</div>
      <h3>Fatores usados</h3>
      <div class="rolagem"><table class="tabela"><thead><tr><th scope="col">Fator</th><th scope="col" class="num">Valor</th><th scope="col">Unidade</th><th scope="col">Origem</th><th scope="col">Situação</th></tr></thead><tbody>
        ${usados.map(f => `<tr><td class="mono">${C.esc(f.id)}</td><td class="num">${N.fmt(f.valor, 4)}</td><td>${C.esc(f.unidade)}</td><td class="origem">${C.esc(f.origem)}</td><td>${SITUACAO_FATOR[f.status] || f.status}</td></tr>`).join("")}
      </tbody></table></div>
      <details><summary>Memória de cálculo, ${r.linhas.length} linhas</summary>
        <div class="rolagem"><table class="tabela"><thead><tr><th scope="col">Registro</th><th scope="col">Item</th><th scope="col">Fórmula</th></tr></thead><tbody>
          ${r.linhas.map(l => `<tr><td><a href="#registro/${l.id}" class="mono">${l.id}</a></td><td>${C.esc(C.nomeItem(l))}</td><td class="mono formula">${C.esc(l.formula)}</td></tr>`).join("")}
        </tbody></table></div></details>
      <div class="form-acoes"><button class="btn" data-clique="exportar">Baixar resultado (.xlsx)</button></div>
    </section>`;
  }

  E.telas.inventario = {
    titulo: "Inventário",
    render(el) {
      const cfg = S.config();
      if (!cfg) { el.innerHTML = C.vazio("Sem inventário ainda", "Importe a primeira planilha para criar a empresa.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const cat = S.catalogo(), fatores = S.fatores(), [ini, fim] = cfg.inventario.periodo, calcula = C.pode("calcular");
      if (!periodo || periodo.empresa !== cfg.empresa.id) periodo = { empresa: cfg.empresa.id, de: ini, ate: M.ultimoMesVencido(cfg, S.hoje()) || ini };
      const v = P.verificar({ config: cfg, catalogo: cat, registros: S.registros(), fatores, de: periodo.de, ate: periodo.ate });
      const ass = K.assinatura(v.aprovados, fatores), ultimo = S.ultimoCalculo();
      const doPeriodo = ultimo && ultimo.de === v.de && ultimo.ate === v.ate ? ultimo : null;
      const emDia = Boolean(doPeriodo && v.ok && doPeriodo.assinatura === ass);
      const pct = v.itens ? Math.round(v.prontos / v.itens * 100) : 0;
      const g7 = !doPeriodo ? "gravada no momento do cálculo." : emDia ? `o cálculo de ${C.dataHora(doPeriodo.em)} está em dia.`
        : `os dados mudaram depois do cálculo de ${C.dataHora(doPeriodo.em)}. O resultado antigo foi escondido: calcule de novo.`;
      el.innerHTML = `
        ${C.cabecalho("Inventário", `O cálculo só é liberado quando todo dado do período está completo, padronizado, com comprovante e aprovado.`,
          `<div class="periodo"><label class="campo">De<input type="month" name="de" value="${v.de}" min="${ini}" max="${fim}"></label>
           <label class="campo">Até<input type="month" name="ate" value="${v.ate}" min="${ini}" max="${fim}"></label></div>`)}
        <section class="portao ${v.ok ? "aberto" : "fechado"}" aria-live="polite">
          <p class="portao-estado">${v.ok ? "Cálculo liberado" : "Cálculo bloqueado"}<span>${N.nomeMesLongo(v.de)} a ${N.nomeMesLongo(v.ate)}</span></p>
          <div class="barra" role="progressbar" aria-label="Itens prontos" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
          <p>${v.prontos} de ${v.itens} itens prontos${v.ok ? "" : `, ${v.pendencias} ${v.pendencias === 1 ? "pendência" : "pendências"} no caminho`}.</p>
          ${v.ok && calcula ? `<button class="btn btn-primario" data-clique="calcular">${doPeriodo ? "Calcular de novo" : "Calcular inventário"}</button>` : ""}
          ${v.ok && !calcula && !emDia ? `<p class="nota">A ESG Now calcula o inventário quando o portão abre.</p>` : ""}
        </section>
        <section class="painel"><h2>O que o portão confere</h2>
          <ul class="criterios">
            ${v.criterios.map(c => `<li class="${c.ok ? "ok" : "falha"}"><details${c.ok ? "" : " open"}>
              <summary><span class="marca-c" aria-hidden="true">${c.ok ? "✓" : "✕"}</span><span>${C.esc(c.titulo)}</span>${c.ok ? "" : `<span class="contador">${c.falhas.length}</span>`}</summary>
              ${c.falhas.length ? `<ul>${c.falhas.map(falhaHTML).join("")}</ul>` : ""}</details></li>`).join("")}
            <li class="${!doPeriodo || emDia ? "ok" : "falha"}"><div class="g7"><span class="marca-c" aria-hidden="true">${!doPeriodo || emDia ? "✓" : "!"}</span><span>Versão congelada: ${C.esc(g7)}</span></div></li>
          </ul>
          ${v.ok ? "" : `<p class="nota">Nenhum número antes do portão. Clique em cada pendência para resolver.</p>`}
        </section>
        ${emDia ? resultadoHTML(doPeriodo, cfg, fatores) : ""}`;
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
