// Detalhe do registro: como chegou × padronizado, alertas com o porquê, comprovantes, ações do analista, versões e histórico.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, X = E.servicos.exportacao;
  const SUGESTAO = { R06: "Conferido com a fatura", R07: "Valor confirmado no comprovante: ", R08: "OS conferida: ", R09: "Estimativa aceita. Método: ",
    R10: "Remetente confirmado pelo cliente", R14: "Equipamento novo confirmado", R16: "Cliente confirmou que não houve consumo" };
  const ROTULO_EXTRA = { gas: "Gás", equipamento: "Equipamento", motivo: "Motivo", ordem_servico: "Ordem de serviço", kg_recuperados: "kg recuperados" };
  const rotulo = s => C.STATUS[s] || s;

  // Mini gráfico da série mensal (dica do kit: "um gráfico de linha mostra o que destoa"). Tracejado = mediana.
  function grafico(cfg, reg) {
    const meses = M.meses(...cfg.inventario.periodo), serie = {};
    for (const r of S.registros())
      if (R.ativo(r) && r.unidade === reg.unidade && r.fonte === reg.fonte && r.valor_normalizado != null && !(r.periodo in serie)) serie[r.periodo] = r.valor_normalizado;
    const ps = meses.filter(p => p in serie);
    if (ps.length < 2) return "";
    const W = 560, H = 150, pad = 26, max = Math.max(...Object.values(serie)) * 1.15 || 1;
    const x = p => (pad + meses.indexOf(p) * (W - 2 * pad) / (meses.length - 1)).toFixed(1);
    const y = v => (H - pad - v / max * (H - 2 * pad)).toFixed(1);
    const med = y(R.mediana(Object.values(serie)));
    return `<figure class="grafico"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Série mensal de ${C.esc(C.nomeItem(cfg, reg))}">
      <line x1="${pad}" x2="${W - pad}" y1="${med}" y2="${med}" class="mediana"/>
      <polyline points="${ps.map(p => `${x(p)},${y(serie[p])}`).join(" ")}" class="linha"/>
      ${ps.map(p => `<circle cx="${x(p)}" cy="${y(serie[p])}" r="${p === reg.periodo ? 6 : 3.5}" class="${p === reg.periodo ? "atual" : "ponto"}"><title>${N.nomeMes(p)}: ${N.fmt(serie[p])}</title></circle>`).join("")}
      ${meses.map(p => `<text x="${x(p)}" y="${H - 6}" class="eixo">${N.MESES[Number(p.slice(5)) - 1]}</text>`).join("")}
    </svg><figcaption>Tracejado: mediana da série · ponto maior: este mês</figcaption></figure>`;
  }

  function alertaComAcao(a, reg, analista) {
    const d = reg.decisoes[a.regra], podeAgir = analista && R.ativo(reg);
    let extra = "";
    if (a.sev === "alerta" && d) extra = `<p class="decidido">✓ Decidido por ${C.esc(d.por)} em ${C.dataBR(d.em)}: ${C.esc(d.motivo)}</p>`;
    else if (a.sev === "alerta" && podeAgir) extra = `<form class="inline" data-acao="decidir" data-regra="${a.regra}">
      <input name="motivo" required value="${C.esc(SUGESTAO[a.regra] || "")}" aria-label="Justificativa da decisão"><button>Aceitar com justificativa</button></form>`;
    else if (a.regra === "R02" && podeAgir) extra = `<p><button data-clique="manter">Este é o válido: arquivar o outro</button></p>`;
    else if (a.sev === "bloqueia") extra = `<p class="nota">Bloqueia: só sai corrigindo o dado (não basta aceitar).</p>`;
    return `<li class="alerta sev-${a.sev}"><span class="sev">${C.SEV[a.sev]}</span> <strong>${a.regra} ${C.esc(R.NOME[a.regra])}</strong>: ${C.esc(a.msg)}${extra}</li>`;
  }

  function acoesHTML(f, pedido) {
    return `<section class="card"><h3>Ações do analista</h3><div class="acoes-analista">
      <details><summary>Pedir ao cliente</summary>
        <form data-acao="pedir"><textarea name="mensagem" rows="3" required aria-label="Mensagem ao cliente">${C.esc(pedido ? pedido[0].toUpperCase() + pedido.slice(1) : "")}</textarea>
        <button>Marcar como aguardando cliente</button></form></details>
      <details><summary>Registrar como estimado</summary>
        <form data-acao="estimado"><input name="motivo" required placeholder="Ex.: Jorge (WhatsApp): a conta sumiu, valor lembrado de memória" aria-label="Motivo"><button>Registrar</button></form>
        <p class="nota">Tira o comprovante presumido e marca evidência E até chegar o comprovante.</p></details>
      <details><summary>Corrigir valor</summary>
        <form data-acao="corrigir"><input type="number" step="any" name="valor" required aria-label="Novo valor">
          <select name="unidade" aria-label="Unidade">${C.opcoes(Object.keys(f.conversoes).map(k => [k, k]), f.unidade_padrao)}</select>
          <input name="motivo" required placeholder="Motivo (ex.: conforme 2ª via da fatura)" aria-label="Motivo"><button>Salvar nova versão</button></form>
        <p class="nota">O valor atual vira versão anterior: nada é apagado.</p></details>
      <details><summary>Rejeitar</summary>
        <form data-acao="rejeitar"><input name="motivo" required placeholder="Motivo da rejeição" aria-label="Motivo"><button class="perigo">Rejeitar registro</button></form>
        <p class="nota">O item volta a ficar sem dado (R01) até chegar outro envio.</p></details>
    </div></section>`;
  }

  E.telas.registro = {
    titulo: "Registro", perfis: ["analista", "cliente"],
    render(el, id) {
      const reg = S.registros().find(r => r.id === id);
      if (!reg) { el.innerHTML = `<section class="card"><p>Registro ${C.esc(id)} não encontrado nesta empresa.</p><p><a href="#painel">← Voltar ao painel</a></p></section>`; return; }
      const cfg = S.config(), f = M.fonte(E.dados.catalogo, reg.fonte), analista = S.perfil() === "analista", o = reg.origem;
      const abertos = reg.alertas.filter(a => R.aberto(a, reg)), nivel = R.nivelEvidencia(reg);
      const outros = S.registros().filter(r => r.chave === reg.chave && r.id !== reg.id);
      const pedido = abertos.map(a => a.pedido).filter(Boolean).join(" ");
      const extras = (f.campos_extras || []).map(c => `<dt>${ROTULO_EXTRA[c]}</dt><dd>${C.esc(reg.extras[c] ?? "") || "—"}</dd>`).join("");
      const versoes = [{ ...reg, atual: true }, ...reg.versoes.slice().reverse()];
      el.innerHTML = `
        <p class="voltar"><a href="#painel">← Voltar ao painel</a></p>
        <div class="titulo-registro">
          <h2>${reg.id} · ${C.esc(C.nomeItem(cfg, reg))}</h2>
          ${C.badge(reg.status)}
          <span class="nivel nivel-${nivel === "—" ? "na" : nivel}" title="Qualidade da evidência: A (documento primário) a E (não comprovado)">Evidência ${nivel}</span>
          ${reg.aguardando ? `<span class="nota">Pedido ao cliente em ${C.dataBR(reg.aguardando.em)}</span>` : ""}
        </div>
        ${outros.length ? `<p class="aviso-inline">Outros registros deste mesmo item: ${outros.map(x => `<a href="#registro/${x.id}">${x.id}</a> (${rotulo(x.status)})`).join(", ")}</p>` : ""}
        <div class="duas">
          <section class="card"><h3>Como chegou</h3>
            <p class="grande">${C.valor(reg.valor_original, reg.unidade_original)}</p>
            <dl>
              <dt>Enviado por</dt><dd>${C.esc(o.remetente)}</dd>
              <dt>Canal</dt><dd>${C.esc(o.canal)}${o.arquivo ? ` · ${C.esc(o.arquivo)}${o.linha ? `, linha ${C.esc(o.linha)}` : ""}` : ""}</dd>
              <dt>Recebido em</dt><dd>${C.dataBR(o.recebido_em)} <small>(prazo ${C.dataBR(M.prazo(cfg, reg.periodo))})</small></dd>
              <dt>Tipo do valor</dt><dd>${X.TIPO[reg.tipo_valor]}</dd>
              <dt>Observação</dt><dd>${C.esc(reg.observacao) || "—"}</dd>
              ${extras}
            </dl>
          </section>
          <section class="card"><h3>Padronizado</h3>
            <p class="grande">${reg.valor_normalizado == null ? "—" : C.valor(reg.valor_normalizado, reg.unidade_normalizada)}</p>
            <dl>
              <dt>Conversão</dt><dd>${reg.conversao ? `${C.esc(reg.conversao)} (automática e exata)` : reg.valor_normalizado == null ? "Não foi possível padronizar" : "Não precisou"}</dd>
              <dt>Fonte</dt><dd>${C.esc(f.categoria)} · Escopo ${f.escopo} (preliminar)</dd>
            </dl>
            ${grafico(cfg, reg)}
          </section>
        </div>
        <section class="card"><h3>Alertas</h3>
          ${reg.alertas.length ? `<ul class="alertas">${reg.alertas.map(a => alertaComAcao(a, reg, analista)).join("")}</ul>` : "<p>Nenhum alerta: passou em todas as regras.</p>"}
        </section>
        <section class="card"><h3>Comprovantes</h3>
          ${reg.evidencias.length ? `<ul class="evidencias">${reg.evidencias.map(e => `<li><span class="nivel nivel-${e.nivel}">${e.nivel}</span> ${C.esc(e.nome)}${e.por ? ` <small>· ${C.esc(e.por)}${e.em ? ", " + C.dataBR(e.em) : ""}</small>` : ""}</li>`).join("")}</ul>`
            : `<p class="nota">Nenhum comprovante. Esperado: ${C.esc(f.evidencia)}.</p>`}
          ${R.ativo(reg) ? `<form class="inline" data-acao="anexar">
            <input type="file" name="arquivo" aria-label="Arquivo do comprovante"><input name="nome" placeholder="ou descreva (ex.: 2ª via da fatura)" aria-label="Descrição do comprovante">
            <select name="nivel" aria-label="Nível da evidência">${C.opcoes([["A", "A · documento primário"], ["B", "B · documental"], ["C", "C · registro manual"], ["D", "D · estimativa justificada"]], "A")}</select>
            <button>Anexar</button></form><p class="nota">No protótipo guardamos só o nome do arquivo.</p>` : ""}
        </section>
        ${analista && R.ativo(reg) ? acoesHTML(f, pedido) : ""}
        <section class="card"><h3>Versões</h3>
          <table class="tabela"><thead><tr><th>Versão</th><th>Valor informado</th><th>Tipo</th><th>Origem</th></tr></thead><tbody>
            ${versoes.map(v => `<tr><td>v${v.versao}${v.atual ? " (atual)" : ""}</td><td>${C.valor(v.valor_original, v.unidade_original)}</td><td>${X.TIPO[v.tipo_valor]}</td>
              <td>${C.esc(v.origem.canal)} · ${C.esc(v.origem.remetente)} · ${C.dataBR(v.origem.recebido_em)}</td></tr>`).join("")}
          </tbody></table>
        </section>
        <section class="card"><h3>Histórico</h3>
          <ol class="historico">${reg.historico.slice().reverse().map(h => `<li><time>${C.dataHora(h.em)}</time> <strong>${C.esc(h.acao)}</strong> · ${C.esc(h.por)}
            ${h.de || h.para ? ` · ${C.esc(rotulo(h.de ?? ""))} → ${C.esc(rotulo(h.para ?? ""))}` : ""}${h.motivo ? `<br><span class="nota">${C.esc(h.motivo)}</span>` : ""}</li>`).join("")}</ol>
        </section>`;

      el.onsubmit = e => {
        e.preventDefault();
        const form = e.target, d = Object.fromEntries(new FormData(form)), por = analista ? "Analista ESG Now" : o.remetente;
        switch (form.dataset.acao) {
          case "decidir": S.decidir(reg, form.dataset.regra, d.motivo.trim()); break;
          case "anexar": {
            const nome = d.arquivo?.name || d.nome.trim();
            if (!nome) return E.app.aviso("Escolha um arquivo ou descreva o comprovante.", "erro");
            S.anexar(reg, nome, d.nivel, por);
            break;
          }
          case "pedir": S.pedir(reg, d.mensagem.trim()); break;
          case "estimado": S.estimado(reg, d.motivo.trim()); break;
          case "corrigir": S.corrigir(reg, Number(d.valor), d.unidade, d.motivo.trim()); break;
          case "rejeitar": S.rejeitar(reg, d.motivo.trim()); break;
          default: return;
        }
        E.app.aviso("Registro atualizado e regras reavaliadas.");
        E.app.atualizar();
      };
      el.onclick = e => {
        if (!e.target.closest("[data-clique=manter]")) return;
        S.manter(reg);
        E.app.aviso("Duplicidade resolvida: o outro registro foi arquivado (não apagado).");
        E.app.atualizar();
      };
    }
  };
})(Ecorganiza);
