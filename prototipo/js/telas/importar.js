// Importar e exportar planilhas: o kit entra "como chegou"; o modelo do Ecorganiza atualiza item a item.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, R = E.nucleo.regras, I = E.servicos.importacao, X = E.servicos.exportacao;

  function resumoHTML(r) {
    const alertas = Object.entries(r.alertas || {}).sort();
    const numeros = [["criados", r.criados], ["atualizados (nova versão)", r.atualizados], ["complementados", r.complementados],
      ["sem alteração", r.sem_alteracao], ["já importados antes", r.ja_importados], ["em branco", r.em_branco], ["em quarentena", r.quarentena.length]];
    return `<section class="card">
      <h3>Última importação: ${C.esc(r.arquivo)} <small>${C.dataHora(r.em)} · ${r.formato === "kit" ? "formato do kit" : "modelo Ecorganiza"}</small></h3>
      <p class="destaque">${r.linhas} linhas lidas · ${r.combinacoes} combinações · ${r.duplicadas} duplicada(s) · ${r.faltando} faltando · ${r.alertas?.R03 || 0} texto em campo numérico</p>
      <ul class="numeros">${numeros.filter(([, n]) => n).map(([t, n]) => `<li><strong>${n}</strong> ${t}</li>`).join("")}</ul>
      ${alertas.length ? `<h4>Alertas nos registros desta importação</h4>
        <ul class="chips">${alertas.map(([k, n]) => `<li class="chip sev-${R.SEV[k]}">${k} ${C.esc(R.NOME[k])}: <strong>${n}</strong></li>`).join("")}</ul>` : ""}
      ${r.quarentena.length ? `<h4>Quarentena (não descartadas: corrija e reimporte)</h4>
        <table class="tabela"><thead><tr><th>Linha</th><th>Motivo</th></tr></thead><tbody>${r.quarentena.map(q => `<tr><td>${q.linha}</td><td>${C.esc(q.motivo)}</td></tr>`).join("")}</tbody></table>` : ""}
      <p><a href="#painel">Ver no painel →</a> · <a href="#inventario">Ver o portão do cálculo →</a></p>
    </section>`;
  }

  E.telas.importar = {
    titulo: "Importar / Exportar", perfis: ["analista"],
    render(el) {
      const cfg = S.config(), imps = S.importacoes(), [ini, fim] = cfg.inventario.periodo;
      const vencido = M.ultimoMesVencido(cfg, S.hoje()), mes = vencido && vencido < fim ? M.mesSeguinte(vencido) : vencido || ini;
      el.innerHTML = `
        <section class="card">
          <h2>Importar planilha</h2>
          <p>Aceita a <strong>planilha do kit</strong> (do jeito que os dados chegaram) ou um <strong>modelo do Ecorganiza</strong> (modelo de coleta ou planilha de pendências respondida pelo cliente).</p>
          <label class="botao primario">Escolher arquivo (.xlsx ou .csv)<input type="file" accept=".xlsx,.xls,.csv" data-acao="importar" hidden></label>
          <p class="nota">Nada é descartado: linha que não dá para entender vai para a quarentena, e o valor original fica guardado ao lado do padronizado.
            Premissa da demo (D9): a planilha do kit não tem coluna de comprovante, então cada valor entra com o comprovante "na pasta do cliente" (nível B).</p>
        </section>
        ${imps.length ? resumoHTML(imps[imps.length - 1]) : ""}
        <section class="card">
          <h2>Exportar</h2>
          <div class="grade-exportar">
            <div><h3>Modelo de coleta do mês</h3><p class="sub">Uma linha por item esperado, já preenchida pela configuração. O cliente só completa quantidade e comprovante.</p>
              <label>Mês <input type="month" name="mes" value="${mes}" min="${ini}" max="${fim}"></label><button data-clique="modelo">Baixar</button></div>
            <div><h3>Pendências para o cliente</h3><p class="sub">O que falta ou está em dúvida, no formato do modelo, com a coluna "pendencia" explicando. A resposta volta por esta tela.</p>
              <button data-clique="pendencias">Baixar</button></div>
            <div><h3>Dados validados</h3><p class="sub">Só aprovados: valor padronizado, original, conversão e nível de evidência.</p><button data-clique="validados">Baixar</button></div>
            <div><h3>Trilha de auditoria</h3><p class="sub">Todo o histórico: quem enviou, o que mudou, quem decidiu e por quê.</p><button data-clique="trilha">Baixar</button></div>
          </div>
        </section>
        ${imps.length > 1 ? `<section class="card"><h3>Importações anteriores</h3><table class="tabela">
          <thead><tr><th>Quando</th><th>Arquivo</th><th class="num">Linhas</th><th class="num">Criados</th><th class="num">Atualizados</th><th class="num">Complementados</th><th class="num">Quarentena</th></tr></thead>
          <tbody>${imps.slice().reverse().map(r => `<tr><td>${C.dataHora(r.em)}</td><td>${C.esc(r.arquivo)}</td><td class="num">${r.linhas}</td><td class="num">${r.criados}</td><td class="num">${r.atualizados}</td><td class="num">${r.complementados}</td><td class="num">${r.quarentena.length}</td></tr>`).join("")}</tbody>
        </table></section>` : ""}
        <section class="card perigo">
          <h3>Recomeçar a demonstração</h3>
          <p class="sub">Apaga os registros da ${C.esc(cfg.empresa.nome)} guardados neste navegador.</p>
          <button class="perigo" data-clique="zerar">Zerar dados desta empresa</button>
        </section>`;
      el.onchange = async e => {
        const arq = e.target.dataset.acao === "importar" && e.target.files[0];
        if (!arq) return;
        try {
          const r = await I.importarArquivo(arq);
          E.app.aviso(`${r.arquivo}: ${r.linhas} linhas lidas, ${r.criados + r.atualizados + r.complementados} registros criados ou atualizados.`);
        } catch (err) { E.app.aviso(err.message, "erro"); }
        E.app.atualizar();
      };
      el.onclick = e => {
        const b = e.target.closest("[data-clique]");
        if (!b) return;
        const baixar = (linhas, aba, nome) => linhas.length
          ? X.baixarPlanilha(linhas, aba, `${nome}_${cfg.empresa.id}.xlsx`) : E.app.aviso("Nada para exportar ainda.", "erro");
        const acoes = {
          modelo: () => { const m = el.querySelector("[name=mes]").value; baixar(X.modeloDeColeta(m), "Coleta", `modelo_coleta_${m}`); },
          pendencias: () => baixar(X.modeloDePendencias(), "Pendencias", "pendencias"),
          validados: () => baixar(X.dadosValidados(), "Validados", "dados_validados"),
          trilha: () => baixar(X.trilha(), "Trilha", "trilha_auditoria"),
          zerar: () => { if (confirm(`Apagar os registros da ${cfg.empresa.nome} neste navegador?`)) { S.zerar(); E.app.atualizar(); } }
        };
        acoes[b.dataset.clique]?.();
      };
    }
  };
})(Ecorganiza);
