// Matriz de dados esperados: o que deve chegar, de quem, em qual unidade e com qual comprovante (gerada, não cadastrada).
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, X = E.servicos.exportacao;

  E.telas.matriz = {
    titulo: "Matriz esperada", perfis: ["analista"],
    render(el) {
      const cfg = S.config(), cat = E.dados.catalogo, [ini, fim] = cfg.inventario.periodo;
      const vencido = M.ultimoMesVencido(cfg, S.hoje()), mes = vencido && vencido < fim ? M.mesSeguinte(vencido) : vencido || ini;
      const itensMes = cfg.unidades.reduce((n, u) => n + u.fontes.length, 0), nMeses = M.meses(ini, fim).length;
      const linhas = cfg.unidades.flatMap(u => u.fontes.map(id => {
        const f = M.fonte(cat, id), p = M.responsavel(cfg, u.id, id, mes);
        return `<tr><td>${C.esc(u.nome)}</td><td><strong>${C.esc(f.nome)}</strong><br><small>${C.esc(f.categoria)}</small></td><td>${f.escopo}</td>
          <td>${p ? `${C.esc(p.nome)} <small>(${C.esc(p.area)})</small>` : "<em>a definir</em>"}</td><td>Mensal</td>
          <td>${C.esc(f.unidade_padrao)}<br><small>aceita: ${C.esc(Object.keys(f.conversoes).join(", "))}</small></td>
          <td>${C.esc(f.evidencia)}</td><td><span class="badge st-aprovado">Sim</span></td></tr>`;
      }));
      const naoAplica = (cfg.nao_aplicaveis || []).map(n => `<tr class="na"><td>${C.esc(M.unidade(cfg, n.unidade)?.nome)}</td><td>${C.esc(M.fonte(cat, n.fonte)?.nome)}</td>
        <td colspan="5">${C.esc(n.justificativa)}</td><td><span class="badge st-esperado">Não se aplica</span></td></tr>`);
      el.innerHTML = `
        <section class="card">
          <h2>Matriz de dados esperados</h2>
          <p class="destaque">${cfg.unidades.length} unidades · ${itensMes} itens por mês → ${itensMes * nMeses} no ano</p>
          <p class="sub">Gerada da configuração (unidades × fontes que se aplicam × meses). Quem envia: responsável vigente em ${N.nomeMes(mes)}.</p>
          <div class="rolagem"><table class="tabela">
            <thead><tr><th>Unidade</th><th>Fonte</th><th>Escopo*</th><th>Quem envia</th><th>Frequência</th><th>Unidade padrão</th><th>Comprovante</th><th>Aplica?</th></tr></thead>
            <tbody>${linhas.join("")}${naoAplica.join("")}</tbody>
          </table></div>
          <p class="nota">* Escopo preliminar: a classificação final depende do controle operacional de cada ativo (decisão D12).</p>
          <div class="acoes">
            <label>Mês <input type="month" name="mes" value="${mes}" min="${ini}" max="${fim}"></label>
            <button class="primario" data-clique="modelo">Baixar modelo de coleta (.xlsx)</button>
          </div>
        </section>`;
      el.onclick = e => {
        if (!e.target.closest("[data-clique=modelo]")) return;
        const m = el.querySelector("[name=mes]").value;
        X.baixarPlanilha(X.modeloDeColeta(m), "Coleta", `modelo_coleta_${cfg.empresa.id}_${m}.xlsx`);
      };
    }
  };
})(Ecorganiza);
