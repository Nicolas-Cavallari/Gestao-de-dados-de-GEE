// Configuração da empresa: tudo o que muda de um cliente para outro vem de dados/ (ou de um .json importado).
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, X = E.servicos.exportacao;
  const tabela = (cab, linhas) => linhas.length
    ? `<table class="tabela"><thead><tr>${cab.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table>`
    : `<p class="nota">Nenhum cadastrado.</p>`;

  E.telas.configuracao = {
    titulo: "Configuração", perfis: ["analista"],
    render(el) {
      const cfg = S.config(), cat = E.dados.catalogo, inv = cfg.inventario;
      const itensMes = cfg.unidades.reduce((n, u) => n + u.fontes.length, 0);
      const nomeU = id => id === "*" ? "Todas" : C.esc(M.unidade(cfg, id)?.nome || id);
      const nomeF = id => id === "*" ? "Todas" : C.esc(M.fonte(cat, id)?.nome || id);
      el.innerHTML = `
        <section class="card">
          <h2>${C.esc(cfg.empresa.nome)}</h2>
          <p class="sub">${C.esc(cfg.empresa.setor)} · inventário ano-base ${inv.ano_base} (${N.nomeMes(inv.periodo[0])} a ${N.nomeMes(inv.periodo[1])}) · ${C.esc(inv.abordagem || "")} · envio até o dia ${inv.prazo_envio_dia} do mês seguinte</p>
          <p class="destaque">${cfg.unidades.length} unidades · ${itensMes} itens por mês, gerados desta configuração. Trocar de empresa é trocar de dados, não de código.</p>
          <div class="acoes">
            <button data-clique="exportar">Exportar configuração (.json)</button>
            <label class="botao">Importar configuração (.json)<input type="file" accept=".json,application/json" data-acao="importar" hidden></label>
          </div>
        </section>
        <section class="card"><h3>Unidades e fontes que se aplicam</h3>
          ${tabela(["Unidade", "Tipo", "Fontes"], cfg.unidades.map(u => `<tr><td><strong>${C.esc(u.nome)}</strong></td><td>${C.esc(u.tipo)}</td><td>${u.fontes.map(f => `<span class="chip">${nomeF(f)}</span>`).join(" ")}</td></tr>`))}
          ${(cfg.nao_aplicaveis || []).length ? `<h4>Não se aplica (com justificativa; não é cobrado)</h4>
            ${tabela(["Unidade", "Fonte", "Justificativa"], cfg.nao_aplicaveis.map(n => `<tr><td>${nomeU(n.unidade)}</td><td>${nomeF(n.fonte)}</td><td>${C.esc(n.justificativa)}</td></tr>`))}` : ""}
        </section>
        <section class="card"><h3>Pessoas e responsabilidades (com vigência)</h3>
          ${tabela(["Pessoa", "Área", "Situação", "Papel", "Unidade", "Fonte", "De", "Até"], cfg.responsabilidades.map(r => {
            const p = M.pessoa(cfg, r.pessoa);
            return `<tr><td>${C.esc(p?.nome || r.pessoa)}</td><td>${C.esc(p?.area)}</td><td>${p?.ativo === false ? "Saiu" : "Ativa"}</td><td>${C.esc(r.papel)}</td>
              <td>${nomeU(r.unidade)}</td><td>${nomeF(r.fonte)}</td><td>${N.nomeMes(r.de)}</td><td>${r.ate ? N.nomeMes(r.ate) : "—"}</td></tr>`;
          }))}
        </section>
        <div class="duas">
          <section class="card"><h3>Ativos</h3>
            ${tabela(["Ativo", "Unidade", "Tipo", "Detalhe"], (cfg.ativos || []).map(a => `<tr><td>${C.esc(a.id)}</td><td>${nomeU(a.unidade)}</td><td>${C.esc(a.tipo)}</td>
              <td>${C.esc([a.local, a.gas, a.sob_controle_operacional ? "sob controle operacional" : ""].filter(Boolean).join(" · "))}</td></tr>`))}
          </section>
          <section class="card"><h3>Eventos de calendário</h3>
            ${tabela(["Evento", "Unidades", "De", "Até"], (cfg.eventos || []).map(ev => `<tr><td>${C.esc(ev.descricao)}</td><td>${ev.unidades === "*" ? "Todas" : [].concat(ev.unidades).map(nomeU).join(", ")}</td><td>${C.dataBR(ev.de)}</td><td>${C.dataBR(ev.ate)}</td></tr>`))}
            <p class="nota">Um evento justifica de uma vez os desvios do período (regra R07).</p>
          </section>
        </div>`;
      el.onclick = e => { if (e.target.closest("[data-clique=exportar]")) X.baixarJSON(cfg, `config_${cfg.empresa.id}.json`); };
      el.onchange = async e => {
        const arq = e.target.dataset.acao === "importar" && e.target.files[0];
        if (!arq) return;
        try {
          S.importarConfiguracao(JSON.parse(await arq.text()));
          E.app.aviso(`Configuração de "${S.config().empresa.nome}" carregada.`);
        } catch (err) { E.app.aviso(err.message, "erro"); }
        E.app.atualizar();
      };
    }
  };
})(Ecorganiza);
