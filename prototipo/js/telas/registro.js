// Registro: como chegou × padronizado, alertas com o porquê, comprovantes, versões e histórico.
// Quem alcança o dado pode corrigir e anexar; decidir alertas, pedir, arquivar e rejeitar é da ESG Now.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras;
  const SUGESTAO = { R06: "Conferido com a fatura", R07: "Valor confirmado no comprovante: ", R08: "OS conferida: ", R09: "Estimativa aceita. Método: ",
    R10: "Remetente confirmado pelo cliente", R14: "Equipamento novo confirmado", R16: "Cliente confirmou que não houve consumo" };
  const EXTRA = { gas: "Gás", equipamento: "Equipamento", motivo: "Motivo", ordem_servico: "Ordem de serviço", kg_recuperados: "kg recuperados" };
  const rotulo = s => C.STATUS[s] || s;

  // A série mensal do mesmo tipo e unidade (dica do kit: "um gráfico de linha mostra o que destoa"). Tracejado: mediana.
  function grafico(cfg, reg) {
    const meses = M.meses(...cfg.inventario.periodo), serie = {};
    for (const r of S.registros())
      if (R.ativo(r) && r.unidade === reg.unidade && r.fonte === reg.fonte && r.valor_normalizado != null && !(r.periodo in serie)) serie[r.periodo] = r.valor_normalizado;
    const ps = meses.filter(p => p in serie);
    if (ps.length < 2) return "";
    const W = 560, H = 150, pad = 24, max = Math.max(...Object.values(serie)) * 1.15 || 1;
    const x = p => (pad + meses.indexOf(p) * (W - 2 * pad) / (meses.length - 1)).toFixed(1);
    const y = v => (H - pad - v / max * (H - 2 * pad)).toFixed(1);
    const med = y(R.mediana(Object.values(serie)));
    return `<figure class="grafico"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Série mensal de ${C.esc(C.nomeItem(reg))}">
      <line x1="${pad}" x2="${W - pad}" y1="${med}" y2="${med}" class="g-mediana"/>
      <polyline points="${ps.map(p => `${x(p)},${y(serie[p])}`).join(" ")}" class="g-linha"/>
      ${ps.map(p => `<circle cx="${x(p)}" cy="${y(serie[p])}" r="${p === reg.periodo ? 6 : 3.5}" class="${p === reg.periodo ? "g-atual" : "g-ponto"}"><title>${N.nomeMes(p)}: ${N.fmt(serie[p])}</title></circle>`).join("")}
      ${meses.map(p => `<text x="${x(p)}" y="${H - 5}" class="g-eixo">${N.MESES[+p.slice(5) - 1]}</text>`).join("")}
    </svg></figure>`;
  }

  function alertaComAcao(a, reg, decide) {
    const d = reg.decisoes[a.regra], ativo = R.ativo(reg);
    let extra = "";
    if (a.sev === "alerta" && d) extra = `<p class="decidido">Decidido por ${C.esc(d.por)} em ${C.dataBR(d.em)}: ${C.esc(d.motivo)}</p>`;
    else if (a.sev === "alerta" && decide && ativo) extra = `<form class="inline" data-acao="decidir" data-regra="${a.regra}">
      <input name="motivo" required value="${C.esc(SUGESTAO[a.regra] || "")}" aria-label="Justificativa da decisão" autocomplete="off"><button class="btn">Aceitar com justificativa</button></form>`;
    else if (a.regra === "R02" && decide && ativo) extra = `<p><button class="btn" data-clique="manter">Este é o válido: arquivar o outro</button></p>`;
    else if (a.sev === "bloqueia") extra = `<p class="nota">Só sai corrigindo o dado; não basta aceitar.</p>`;
    return `<li class="alerta a-${a.sev}"><span class="sev">${C.SEV[a.sev]}</span><div><strong>${C.esc(R.NOME[a.regra])}</strong> ${C.esc(a.msg)}${extra}</div></li>`;
  }

  E.telas.registro = {
    titulo: "Registro",
    render(el, id) {
      const reg = S.registros().find(r => r.id === id);
      if (!reg || !C.alcanca(reg)) {
        el.innerHTML = C.vazio(reg ? "Este dado é de outro setor" : "Registro não encontrado",
          reg ? "Seu perfil não tem acesso a ele. Peça ao gestor da empresa se precisar." : `Não achamos ${C.esc(id)} nesta empresa.`, `<a class="btn" href="#dados">Voltar aos dados</a>`);
        return;
      }
      const cfg = S.config(), f = M.fonte(S.catalogo(), reg.fonte), o = reg.origem, decide = C.pode("decidir"), ativo = R.ativo(reg);
      const abertos = reg.alertas.filter(a => R.aberto(a, reg)), nivel = R.nivelEvidencia(reg);
      const outros = S.registros().filter(r => r.chave === reg.chave && r.id !== reg.id);
      const pedido = abertos.map(a => a.pedido).filter(Boolean).join(" ");
      const extras = (f.campos_extras || []).map(c => `<dt>${EXTRA[c]}</dt><dd>${C.esc(reg.extras[c] ?? "") || "—"}</dd>`).join("");
      const versoes = [{ ...reg, atual: true }, ...reg.versoes.slice().reverse()];
      el.innerHTML = `
        <p class="voltar"><a href="#dados">Dados</a></p>
        <header class="topo-pagina topo-registro">
          <div><h1>${C.esc(f.nome)} <span class="mes-titulo">${N.nomeMesLongo(reg.periodo)}</span></h1>
            <p>${C.esc(M.unidade(cfg, reg.unidade).nome)}, registro <span class="mono">${reg.id}</span>${reg.versao > 1 ? `, versão ${reg.versao}` : ""}</p></div>
          <div class="selos">${C.selo(reg.status)}<span class="nivel n-${nivel === "—" ? "na" : nivel}" title="Qualidade da evidência: A (documento primário) a E (não comprovado)">Evidência ${nivel}</span></div>
        </header>
        ${outros.length ? `<p class="aviso-faixa">Este mês tem outro registro: ${outros.map(x => `<a href="#registro/${x.id}" class="mono">${x.id}</a> (${rotulo(x.status)})`).join(", ")}.</p>` : ""}
        ${reg.aguardando ? `<p class="aviso-faixa">Pedido ao cliente em ${C.dataBR(reg.aguardando.em)}: ${C.esc(reg.aguardando.mensagem)}</p>` : ""}
        <div class="colunas">
          <section class="painel"><h2>Como chegou</h2>
            <p class="grande-num">${C.valor(reg.valor_original, reg.unidade_original)}</p>
            <dl class="ficha">
              <dt>Enviado por</dt><dd>${C.esc(o.remetente || "—")}</dd>
              <dt>Canal</dt><dd>${C.esc(o.canal)}${o.arquivo ? `, ${C.esc(o.arquivo)}${o.linha ? `, linha ${C.esc(o.linha)}` : ""}` : ""}</dd>
              <dt>Recebido em</dt><dd>${C.dataBR(o.recebido_em)} <span class="nota">(prazo ${C.dataBR(M.prazo(cfg, reg.periodo))})</span></dd>
              <dt>O valor é</dt><dd>${C.TIPO[reg.tipo_valor]}</dd>
              <dt>Observação</dt><dd>${C.esc(reg.observacao) || "—"}</dd>${extras}
            </dl>
          </section>
          <section class="painel"><h2>Padronizado</h2>
            <p class="grande-num">${reg.valor_normalizado == null ? "—" : C.valor(reg.valor_normalizado, reg.unidade_normalizada)}</p>
            <dl class="ficha">
              <dt>Conversão</dt><dd>${reg.conversao ? `${C.esc(reg.conversao)}, automática e exata` : reg.valor_normalizado == null ? "Não deu para padronizar" : "Não precisou"}</dd>
              <dt>Classificação</dt><dd>${C.esc(f.categoria)}${f.escopo ? `, Escopo ${f.escopo}` : ", fora do inventário de GEE"}</dd>
            </dl>
            ${grafico(cfg, reg)}
          </section>
        </div>
        <section class="painel"><h2>Alertas</h2>
          ${reg.alertas.length ? `<ul class="alertas">${reg.alertas.map(a => alertaComAcao(a, reg, decide)).join("")}</ul>` : "<p>Nenhum alerta: passou em todas as regras.</p>"}</section>
        <section class="painel"><h2>Comprovantes</h2>
          ${reg.evidencias.length ? `<ul class="evidencias">${reg.evidencias.map(e => `<li><span class="nivel n-${e.nivel}">${e.nivel}</span>${C.esc(e.nome)}${e.por ? ` <span class="nota">${C.esc(e.por)}${e.em ? ", " + C.dataBR(e.em) : ""}</span>` : ""}</li>`).join("")}</ul>`
            : `<p class="nota">Nenhum comprovante. Esperado: ${C.esc(f.evidencia)}.</p>`}
          ${ativo ? `<form class="inline" data-acao="anexar">
            <input type="file" name="arquivo" aria-label="Arquivo do comprovante"><input name="nome" placeholder="ou descreva, ex.: 2ª via da fatura…" aria-label="Descrição do comprovante" autocomplete="off">
            <select name="nivel" aria-label="Nível da evidência">${C.opcoes([["A", "A, documento primário"], ["B", "B, documental"], ["C", "C, registro manual"], ["D", "D, estimativa justificada"]], "A")}</select>
            <button class="btn">Anexar</button></form>` : ""}
        </section>
        ${ativo ? `<section class="painel"><h2>Mudar este dado</h2><div class="acoes-registro">
          <details${abertos.some(a => a.sev === "bloqueia") ? " open" : ""}><summary>Corrigir o valor</summary>
            <form data-acao="corrigir" class="inline"><input type="number" step="any" name="valor" required aria-label="Novo valor" inputmode="decimal">
              <select name="unidade" aria-label="Unidade">${C.opcoes(Object.keys(f.conversoes).map(k => [k, k]), f.unidade_padrao)}</select>
              <input name="motivo" required placeholder="Motivo, ex.: conforme a 2ª via da fatura…" aria-label="Motivo" autocomplete="off"><button class="btn btn-primario">Salvar nova versão</button></form>
            <p class="nota">O valor atual vira versão anterior. Nada é apagado.</p></details>
          ${decide ? `<details><summary>Pedir ao cliente</summary>
            <form data-acao="pedir"><textarea name="mensagem" rows="3" required aria-label="Mensagem ao cliente">${C.esc(pedido ? pedido[0].toUpperCase() + pedido.slice(1) : "")}</textarea>
              <button class="btn">Marcar como aguardando cliente</button></form></details>
          <details><summary>Registrar como estimado</summary>
            <form data-acao="estimado" class="inline"><input name="motivo" required placeholder="Ex.: Jorge (WhatsApp): a conta sumiu, valor lembrado de memória…" aria-label="Motivo" autocomplete="off"><button class="btn">Registrar</button></form>
            <p class="nota">Tira o comprovante presumido e marca evidência E até chegar o comprovante.</p></details>
          <details><summary>Rejeitar</summary>
            <form data-acao="rejeitar" class="inline"><input name="motivo" required placeholder="Motivo da rejeição…" aria-label="Motivo" autocomplete="off"><button class="btn btn-perigo">Rejeitar registro</button></form>
            <p class="nota">O mês volta a ficar sem dado até chegar outro envio.</p></details>` : ""}
        </div></section>` : ""}
        <div class="colunas">
          <section class="painel"><h2>Versões</h2><ol class="versoes">${versoes.map(v => `<li><span class="mono">v${v.versao}</span> ${C.valor(v.valor_original, v.unidade_original)}
            <span class="nota">${C.esc(v.origem.canal)}, ${C.esc(v.origem.remetente || "—")}, ${C.dataBR(v.origem.recebido_em)}${v.atual ? ", atual" : ""}</span></li>`).join("")}</ol></section>
          <section class="painel"><h2>Histórico</h2><ol class="historico">${reg.historico.slice().reverse().map(h => `<li><time>${C.dataHora(h.em)}</time>
            <span><strong>${C.esc(h.acao)}</strong>, ${C.esc(h.por)}${h.de || h.para ? `: ${C.esc(rotulo(h.de ?? ""))} → ${C.esc(rotulo(h.para ?? ""))}` : ""}${h.motivo ? `<br><span class="nota">${C.esc(h.motivo)}</span>` : ""}</span></li>`).join("")}</ol></section>
        </div>`;

      el.onsubmit = e => {
        e.preventDefault();
        const form = e.target, d = Object.fromEntries(new FormData(form));
        try {
          switch (form.dataset.acao) {
            case "decidir": S.decidir(reg, form.dataset.regra, d.motivo.trim()); break;
            case "anexar": {
              const nome = d.arquivo?.name || d.nome.trim();
              if (!nome) return E.app.aviso("Escolha um arquivo ou descreva o comprovante.", "erro");
              S.anexar(reg, nome, d.nivel); break;
            }
            case "corrigir": S.corrigir(reg, Number(d.valor), d.unidade, d.motivo.trim()); break;
            case "pedir": S.pedir(reg, d.mensagem.trim()); break;
            case "estimado": S.estimado(reg, d.motivo.trim()); break;
            case "rejeitar": if (!confirm("Rejeitar este registro? Ele fica guardado, mas o mês volta a ficar sem dado.")) return; S.rejeitar(reg, d.motivo.trim()); break;
            default: return;
          }
          E.app.aviso("Registro atualizado e conferido de novo.");
        } catch (err) { E.app.aviso(err.message, "erro"); }
        E.app.atualizar();
      };
      el.onclick = e => {
        if (!e.target.closest("[data-clique=manter]")) return;
        S.manter(reg);
        E.app.aviso("Duplicidade resolvida: o outro registro foi arquivado, não apagado.");
        E.app.atualizar();
      };
    }
  };
})(Ecorganiza);
