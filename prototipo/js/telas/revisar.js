// Passo 2, revisar: a planilha organizada. Cada linha é um tipo de dado de uma unidade; cada coluna, um mês.
// Clicar num valor abre o painel do dado: o problema em uma frase, os meses com a linha de cada um na planilha
// original e a correção ali mesmo. "Resolver pendências" passa por elas uma a uma.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, A = E.nucleo.acesso, X = E.servicos.exportacao;
  const esc = C.esc;
  // Botão de "está certo" de cada alerta e o motivo que fica no histórico.
  const ACEITE = { R06: ["A conversão está certa", "Conversão conferida"], R07: ["O valor está certo", "Valor conferido"],
    R08: ["Está certo sem a OS", "Recarga conferida sem ordem de serviço"], R09: ["Aceitar sem comprovante", "Aceito sem comprovante"],
    R10: ["O remetente está certo", "Remetente confirmado"], R14: ["Este tipo vale aqui", "Tipo confirmado nesta unidade"], R16: ["Não houve consumo mesmo", "Zero confirmado"] };
  const CAMPO = { ordem_servico: "Nº da ordem de serviço", equipamento: "Equipamento", gas: "Gás" };
  const ICONE = { ok: "ok", conferir: "alerta", duplicado: "duas", falta: "falta", futuro: "mes" };
  let ultimo = null;   // item aberto na última renderização: para focar o painel ao abrir e a célula ao fechar

  const pendentes = itens => itens.filter(i => C.PENDENTE.has(i.st));
  const href = (chave, fila) => C.comQuery("revisar", { item: chave, fila: fila ? "1" : "" });
  const arquivoDe = r => r ? [r.origem, ...r.versoes.slice().reverse().map(v => v.origem)].find(o => o.arquivo) || null : null;
  const linhaDe = o => o.linha_excel || o.linha;
  const lista = xs => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}` : xs[0] || "";
  const meus = () => S.itens().filter(C.alcanca);

  // ---------- topo: quem, quanto está pronto e a próxima ação ----------
  function topoHTML(cfg, itens, q) {
    const u = S.usuario(), resp = u.papel === "responsavel", venc = itens.filter(i => i.st !== "futuro");
    const ok = venc.filter(i => i.st === "ok").length, pend = pendentes(itens), falta = pend.filter(i => i.st === "falta").length, conferir = pend.length - falta;
    const pct = n => venc.length ? (n / venc.length * 100).toFixed(2) : 0, imp = q.importado ? S.importacoes().at(-1) : null;
    return `
      ${imp ? `<div class="faixa faixa-ok" role="status">${C.icone("ok")}<div><p><strong>${esc(imp.arquivo)} organizada.</strong> ${imp.criados} ${imp.criados === 1 ? "dado novo" : "dados novos"}${imp.atualizados ? `, ${imp.atualizados} ${imp.atualizados === 1 ? "atualizado" : "atualizados"}` : ""}${imp.sem_alteracao ? `, ${imp.sem_alteracao} iguais aos de antes` : ""}. ${pend.length ? `${pend.length} ${pend.length === 1 ? "precisa" : "precisam"} de você.` : "Tudo conferido."}</p>
        ${imp.quarentena.length ? `<details><summary>${imp.quarentena.length} ${imp.quarentena.length === 1 ? "linha não entendida" : "linhas não entendidas"}</summary><ul>${imp.quarentena.map(x => `<li>Linha ${x.linha}: ${esc(x.motivo)}</li>`).join("")}</ul></details>` : ""}</div></div>` : ""}
      ${q.pronto && !pend.length ? `<div class="faixa faixa-ok" role="status">${C.icone("ok")}<div><p><strong>Tudo conferido.</strong> Os dados estão prontos para a plataforma da ESG Now.</p></div></div>` : ""}
      <header class="rev-topo">
        <div>
          <h1>${resp ? `Olá, ${esc(u.nome)}` : esc(cfg.empresa.nome)}</h1>
          <p>${resp ? `Você responde por ${esc(lista(A.resumo(cfg, S.catalogo(), u.pessoa)) || "nenhum dado ainda")}.` : `Inventário de ${cfg.inventario.ano_base}.`}
            <strong>${ok}</strong> de ${venc.length} dados conferidos.</p>
        </div>
        <div class="rev-acoes">
          ${C.pode("importar") ? `<a class="btn" href="#importar">${C.icone("subir", 18)}Importar atualização</a>` : ""}
          ${pend.length ? `<a class="btn btn-primario btn-grande" href="${href(pend[0].chave, true)}">Resolver ${pend.length} ${pend.length === 1 ? "pendência" : "pendências"}</a>`
            : C.pode("inventario") ? `<a class="btn btn-primario btn-grande" href="#exportar">${C.icone("baixar")}Exportar planilha</a>` : ""}
        </div>
      </header>
      <div class="placar" aria-hidden="true"><span class="p-ok" style="width:${pct(ok)}%"></span><span class="p-conferir" style="width:${pct(conferir)}%"></span><span class="p-falta" style="width:${pct(falta)}%"></span></div>
      <ul class="legenda">
        <li><span class="amostra c-ok"></span>${ok} conferidos</li>
        <li><span class="amostra c-conferir"></span>${conferir} para conferir</li>
        <li><span class="amostra c-falta"></span>${falta} faltando</li>
        <li><span class="amostra c-futuro"></span>ainda no prazo</li>
      </ul>`;
  }

  // ---------- a grade: unidade › tipo de dado × mês, com o valor padronizado em cada célula ----------
  function celula(it, j, q) {
    if (!it) return `<span class="cel c-vazia" aria-hidden="true"></span>`;
    const r = it.reg, v = r?.valor_normalizado;
    const bruto = String(r?.valor_original ?? ""), texto = it.st === "falta" ? "falta" : !r ? "" : v != null ? N.fmt(v, 2) : bruto.length > 9 ? `${bruto.slice(0, 8)}…` : bruto;
    const sinal = it.st === "duplicado" ? "<i>2×</i>" : it.st === "conferir" ? "<i>!</i>" : "";
    const rotulo = `${C.nomeTipo(it.fonte, true)}, ${C.nomeUnidade(it.unidade)}, ${N.nomeMesLongo(it.periodo)}: ${r ? (v != null ? `${N.fmt(v)} ${r.unidade_normalizada}` : `“${r.valor_original}”`) : "sem valor"}. ${C.ESTADO[it.st]}.`;
    return `<a class="cel c-${it.st}${it.chave === q.item ? " sel" : ""}" href="${href(it.chave, q.fila)}" data-chave="${esc(it.chave)}" aria-label="${esc(rotulo)}" style="--j:${j}">${esc(texto)}${sinal}</a>`;
  }

  function gradeHTML(cfg, itens, q) {
    const meses = M.meses(...cfg.inventario.periodo), cat = S.catalogo(), porChave = new Map(itens.map(i => [i.chave, i]));
    const corpo = cfg.unidades.map(u => {
      const tipos = [...new Set(itens.filter(i => i.unidade === u.id).map(i => i.fonte))];
      if (!tipos.length) return "";
      const pend = itens.filter(i => i.unidade === u.id && C.PENDENTE.has(i.st)).length;
      return `<tbody><tr class="g-unidade"><th colspan="${meses.length + 1}" scope="rowgroup"><span>${esc(u.nome)}</span>${u.tipo && u.tipo !== "Unidade" ? `<small>${esc(u.tipo)}</small>` : ""}${pend ? `<em>${pend} para resolver</em>` : ""}</th></tr>
        ${tipos.map(fonte => { const f = M.fonte(cat, fonte); return `<tr><th scope="row" class="g-tipo">${esc(f.curto)}<small>${esc(f.unidade_padrao)}</small></th>${meses.map((p, j) =>
          `<td>${celula(porChave.get(M.chave(cfg.empresa.id, u.id, fonte, p)), j, q)}</td>`).join("")}</tr>`; }).join("")}</tbody>`;
    }).join("");
    return `<div class="grade-caixa" data-manter-rolagem><table class="grade${q.importado ? " entra" : ""}">
      <caption class="sr">Dados por unidade, tipo e mês. Cada célula abre o dado.</caption>
      <thead><tr><th scope="col" class="g-tipo">Tipo de dado</th>${meses.map(p => `<th scope="col">${N.MESES[+p.slice(5) - 1]}</th>`).join("")}</tr></thead>
      ${corpo}</table></div>`;
  }

  // ---------- o painel do dado ----------
  function valorHTML(cfg, it) {
    const r = it.reg, estado = `<span class="estado e-${it.st}">${C.icone(ICONE[it.st], 16)}${C.ESTADO[it.st]}</span>`;
    if (!r) return `<div class="g-valor">${estado}<p class="g-num g-sem">${it.st === "futuro" ? `O prazo vai até ${C.dataBR(M.prazo(cfg, it.periodo))}` : "Sem valor"}</p></div>`;
    const v = r.valor_normalizado, explicado = r.alertas.find(a => a.explicado);
    return `<div class="g-valor">${estado}
      <p class="g-num">${v != null ? C.valor(v, r.unidade_normalizada) : `“${esc(r.valor_original)}”`}</p>
      ${r.conversao ? `<p class="nota">Chegou como ${C.valor(r.valor_original, r.unidade_original)}.</p>` : ""}
      ${r.tipo_valor !== "medido" ? `<p class="nota">${X.VALOR[r.tipo_valor]}.</p>` : ""}
      ${explicado ? `<p class="nota">${esc(explicado.msg)}</p>` : ""}</div>`;
  }

  const unidadesDe = (f, sel) => C.opcoes(Object.keys(f.conversoes).map(k => [k, k]), sel || f.unidade_padrao);
  const formCorrigir = (r, f) => `<form class="p-form" data-acao="corrigir">
      <label class="campo">Valor certo<span class="campo-un"><input name="valor" type="number" step="any" inputmode="decimal" required value="${esc(r.valor_normalizado ?? N.lerNumero(r.valor_original).valor ?? "")}">
        <select name="unidade" aria-label="Unidade de medida">${unidadesDe(f)}</select></span></label>
      ${r.evidencias.length ? "" : anexo("Anexar comprovante")}
      <button class="btn btn-primario">Salvar valor</button></form>`;
  const corrigirRecolhido = (r, f) => `<details class="p-mais"><summary>${C.icone("lapis", 16)}Corrigir o valor</summary>${formCorrigir(r, f)}</details>`;
  const aceitar = regra => `<button type="button" class="btn" data-acao="decidir" data-regra="${regra}">${C.icone("ok", 18)}${ACEITE[regra][0]}</button>`;
  const anexo = (rotulo, auto) => `<label class="anexo">${C.icone("clipe", 18)}<span>${rotulo}</span><input type="file" name="arquivo"${auto ? " data-anexar" : ""}></label>`;
  const cartao = (sev, icone, titulo, texto, acoes) => `<section class="problema p-${sev}"><h3>${C.icone(icone, 18)}${esc(titulo)}</h3>${texto ? `<p>${texto}</p>` : ""}<div class="p-acoes">${acoes || `<p class="nota">A ESG Now confere este ponto.</p>`}</div></section>`;

  function formPreencher(it, f, tipico) {
    return `<form class="p-form" data-acao="preencher">
      <label class="campo">Quantidade<span class="campo-un"><input name="valor" type="number" step="any" inputmode="decimal" required${tipico ? ` placeholder="ex.: ${N.fmt(Math.round(tipico))}"` : ""}>
        <select name="unidade" aria-label="Unidade de medida">${unidadesDe(f)}</select></span></label>
      ${f.exige_os ? `<div class="p-extras"><label class="campo">Gás<select name="gas">${C.opcoes(E.dados.gases.map(g => [g.id, g.id]), "R-410A")}</select></label>
        <label class="campo">${CAMPO.ordem_servico}<input name="ordem_servico" autocomplete="off" spellcheck="false"></label>
        <label class="campo">${CAMPO.equipamento}<input name="equipamento" autocomplete="off"></label></div>` : ""}
      ${anexo("Anexar comprovante")}
      <div class="p-acoes"><button class="btn btn-primario">Salvar</button>${f.aceita_zero ? `<button class="btn" data-zero formnovalidate>Não houve consumo</button>` : ""}</div></form>`;
  }

  function alertaHTML(a, r, f, decide, mexe) {
    const titulo = a.titulo || R.NOME[a.regra], icone = a.sev === "bloqueia" ? "falta" : "alerta";
    let acoes = "";
    if (["R03", "R04", "R15"].includes(a.regra)) acoes = mexe ? formCorrigir(r, f) : "";
    else if (a.regra === "R08") acoes = (mexe ? `<form class="p-form" data-acao="completar">${(a.faltam || []).map(c => c === "gas"
      ? `<label class="campo">${CAMPO.gas}<select name="gas">${C.opcoes(E.dados.gases.map(g => [g.id, g.id]), "R-410A")}</select></label>`
      : `<label class="campo">${CAMPO[c]}<input name="${c}" required autocomplete="off"${c === "ordem_servico" ? ' spellcheck="false" placeholder="ex.: OS-2026-041"' : ""}></label>`).join("")}
      <button class="btn btn-primario">Salvar</button></form>` : "") + (decide ? aceitar("R08") : "");
    else if (a.regra === "R09") acoes = r.tipo_valor === "estimado" ? (decide ? `<button type="button" class="btn" data-acao="decidir" data-regra="R09">${C.icone("ok", 18)}Aceitar a estimativa</button>` : "")
      : (mexe ? anexo("Anexar comprovante", true) : "") + (decide ? aceitar("R09") : "");
    else if (a.regra === "R07") acoes = (decide ? aceitar("R07") + `<button type="button" class="btn" data-acao="estimativa">É uma estimativa</button>` : "") + (mexe ? corrigirRecolhido(r, f) : "");
    else if (ACEITE[a.regra]) acoes = (decide ? aceitar(a.regra) : "") + (mexe ? corrigirRecolhido(r, f) : "");
    return cartao(a.sev, icone, titulo, esc(a.msg), acoes);
  }

  function problemasHTML(cfg, it, f, tipico) {
    const r = it.reg, decide = C.pode("decidir"), mexe = C.alcanca(it);
    if (!r) return it.st === "falta" ? cartao("bloqueia", "falta", "Não veio na planilha", "", mexe ? formPreencher(it, f, tipico) : "")
      : cartao("info", "mes", "Ainda não chegou", "", mexe ? formPreencher(it, f, tipico) : "");
    if (it.st === "duplicado") return cartao("bloqueia", "duas", "Veio duas vezes", "Escolha o envio que vale. O outro fica guardado, não é apagado.",
      `<div class="dups">${it.regs.map(x => { const o = arquivoDe(x); return `<div class="dup"><p class="g-num">${C.valor(x.valor_original, x.unidade_original)}</p>
        <p class="nota">${esc(x.origem.canal)}, ${C.dataBR(x.origem.recebido_em)}${o ? `<br>linha ${linhaDe(o)}` : ""}</p>
        ${decide ? `<button type="button" class="btn" data-acao="manter" data-id="${x.id}">Usar este</button>` : ""}</div>`; }).join("")}</div>${decide ? "" : `<p class="nota">A ESG Now escolhe o envio que vale.</p>`}`);
    const abertos = r.alertas.filter(a => R.aberto(a, r));
    if (!abertos.length) return mexe ? `<div class="g-certo">${corrigirRecolhido(r, f)}</div>` : "";
    return abertos.map(a => alertaHTML(a, r, f, decide, mexe)).join("");
  }

  // Os meses do mesmo dado: a barra mostra o valor e, embaixo, a linha de cada mês na planilha original.
  function serieHTML(cfg, it, f, porMes, med) {
    const meses = M.meses(...cfg.inventario.periodo), valores = Object.values(porMes).map(x => x.valor_normalizado).filter(v => typeof v === "number");
    if (!valores.length) return "";
    const max = Math.max(...valores, med || 0) || 1, venceu = p => M.prazo(cfg, p) < S.hoje();
    return `<section class="g-secao"><h3>Mês a mês</h3>
      <ol class="serie" style="--m:${(med / max * 100).toFixed(1)}%">${meses.map(p => {
        const x = porMes[p], v = x?.valor_normalizado, o = arquivoDe(x), cls = [p === it.periodo ? "atual" : "", !x ? (venceu(p) ? "falta" : "futuro") : ""].join(" ").trim();
        const dica = `${N.nomeMes(p)}: ${x ? (typeof v === "number" ? `${N.fmt(v)} ${f.unidade_padrao}` : `“${x.valor_original}”`) : "sem dado"}${o ? `, linha ${linhaDe(o)}` : ""}`;
        return `<li class="${cls}" title="${esc(dica)}"><span class="s-barra"><span style="height:${typeof v === "number" ? Math.max(3, v / max * 100).toFixed(1) : 0}%"></span></span>
          <span class="s-mes">${N.MESES[+p.slice(5) - 1]}</span><span class="s-linha">${o ? linhaDe(o) : !x && venceu(p) ? "falta" : ""}</span></li>`;
      }).join("")}</ol>
      <p class="nota">O tracejado é o normal dos outros meses (${N.fmt(Math.round(med))} ${esc(f.unidade_padrao)}). Embaixo de cada mês, a linha dele na planilha.</p></section>`;
  }

  function linhaDaPlanilha(o) {
    if (!o.bruto) return `<p>${esc(o.arquivo)}, linha ${linhaDe(o)}.</p>`;
    const mapa = S.importacoes().find(i => i.arquivo === o.arquivo)?.mapa || {}, lido = new Set([mapa.quantidade, mapa.unidade_medida]), cab = Object.keys(o.bruto);
    return `<p class="g-arquivo">${C.icone("planilha", 16)}${esc(o.arquivo)}, linha ${linhaDe(o)}</p>
      <div class="folha-rolagem"><table class="folha"><thead><tr class="cab"><th></th>${cab.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead>
      <tbody><tr><th scope="row">${linhaDe(o)}</th>${cab.map(h => `<td${lido.has(h) ? ' class="lido"' : ""}>${esc(o.bruto[h])}</td>`).join("")}</tr></tbody></table></div>`;
  }

  function origemHTML(cfg, it, f) {
    const r = it.reg, resp = M.responsavel(cfg, it.unidade, it.fonte, it.periodo);
    const quem = resp ? `<p class="g-quem">${C.icone("pessoa", 18)}<span>Quem envia: <strong>${esc(resp.nome)}</strong>${resp.setor ? `, ${esc(resp.setor)}` : ""}</span></p>` : "";
    if (!r) {
      const juntos = S.registros().filter(x => R.ativo(x) && x.unidade === it.unidade && x.periodo === it.periodo && arquivoDe(x));
      return `<section class="g-secao"><h3>Onde deveria estar</h3>
        <p>${juntos.length ? `Em ${N.nomeMes(it.periodo)}, a planilha trouxe de ${esc(C.nomeUnidade(it.unidade))}: ${lista(juntos.map(x => `${esc(C.nomeTipo(x.fonte))} na linha ${linhaDe(arquivoDe(x))}`))}. ${esc(f.curto)} não veio.`
          : `Nenhum dado de ${esc(C.nomeUnidade(it.unidade))} chegou em ${N.nomeMes(it.periodo)}.`}</p>${quem}</section>`;
    }
    const o = arquivoDe(r), agora = r.origem;
    return `<section class="g-secao"><h3>${o === agora ? "Na planilha" : "De onde veio"}</h3>
      ${o !== agora ? `<p>${agora.canal === "Ecorganiza" ? "Preenchido" : "Corrigido"} no Ecorganiza por <strong>${esc(agora.preenchido_por || agora.remetente || "—")}</strong> em ${C.dataBR(agora.recebido_em)}.${o ? " Antes, na planilha:" : ""}</p>` : ""}
      ${o ? linhaDaPlanilha(o) : ""}${quem}</section>`;
  }

  function historicoHTML(r) {
    const h = (r?.historico || []).filter(x => x.por !== "Sistema");
    if (!h.length) return "";
    return `<details class="g-hist"><summary>Histórico (${h.length})</summary><ol>${h.slice().reverse().map(x => `<li><time>${C.dataHora(x.em)}</time>
      <span><strong>${esc(x.acao)}</strong>, ${esc(x.por)}${x.de || x.para ? `: ${esc(x.de ?? "")} → ${esc(x.para ?? "")}` : ""}${x.motivo ? `<br><span class="nota">${esc(x.motivo)}</span>` : ""}</span></li>`).join("")}</ol></details>`;
  }

  function painelHTML(cfg, it, itens, q) {
    const f = M.fonte(S.catalogo(), it.fonte), pend = pendentes(itens), pos = itens.indexOf(it);
    const porMes = {};
    for (const x of S.registros()) if (R.ativo(x) && x.unidade === it.unidade && x.fonte === it.fonte && !(x.periodo in porMes)) porMes[x.periodo] = x;
    const outros = Object.entries(porMes).filter(([p]) => p !== it.periodo).map(([, x]) => x.valor_normalizado).filter(v => typeof v === "number");
    const med = outros.length ? R.mediana(outros) : 0;
    const depois = pend.find(i => itens.indexOf(i) > pos) || pend.find(i => i !== it), antes = [...pend].reverse().find(i => itens.indexOf(i) < pos) || [...pend].reverse().find(i => i !== it);
    const n = pend.indexOf(it);
    return `<aside class="gaveta" aria-labelledby="g-titulo">
      <header class="g-topo"><div><p class="g-onde">${esc(C.nomeUnidade(it.unidade))}</p><h2 id="g-titulo" tabindex="-1">${esc(f.nome)}, ${N.nomeMesLongo(it.periodo)}</h2></div>
        <a class="btn-icone" href="#revisar" aria-label="Fechar o painel">${C.icone("fechar")}</a></header>
      <div class="g-corpo" data-manter-rolagem>
        ${valorHTML(cfg, it)}
        ${problemasHTML(cfg, it, f, med)}
        ${serieHTML(cfg, it, f, porMes, med)}
        ${origemHTML(cfg, it, f)}
        ${historicoHTML(it.reg)}
      </div>
      <footer class="g-fila">${pend.length ? `<span>${n >= 0 ? `Pendência ${n + 1} de ${pend.length}` : `${pend.length} ${pend.length === 1 ? "pendência" : "pendências"}`}</span>
        ${antes && antes !== it ? `<a class="btn" href="${href(antes.chave, true)}">${C.icone("anterior", 18)}Anterior</a>` : ""}
        ${depois && depois !== it ? `<a class="btn btn-primario" href="${href(depois.chave, true)}">Próxima${C.icone("proximo", 18)}</a>` : ""}`
        : `<span>Tudo conferido.</span>${C.pode("inventario") ? `<a class="btn btn-primario" href="#exportar">${C.icone("baixar", 18)}Exportar planilha</a>` : ""}`}</footer>
    </aside>`;
  }

  // ---------- ações do painel ----------
  function preencher(cfg, it, d, zero) {
    const u = S.usuario(), f = M.fonte(S.catalogo(), it.fonte), resp = M.responsavel(cfg, it.unidade, it.fonte, it.periodo), proprio = u.papel === "responsavel";
    if (!zero && String(d.valor ?? "") === "") throw new Error("Informe a quantidade ou use “Não houve consumo”.");
    const extras = f.exige_os && !zero ? Object.fromEntries(["gas", "ordem_servico", "equipamento"].map(c => [c, String(d[c] ?? "").trim()]).filter(([, v]) => v)) : {};
    const r = S.receber({ unidade: it.unidade, fonte: it.fonte, periodo: it.periodo, valor_original: zero ? 0 : Number(d.valor), unidade_original: zero ? f.unidade_padrao : d.unidade,
      tipo_valor: zero ? "zero_confirmado" : "medido", observacao: "", extras,
      evidencias: d.arquivo?.name ? [{ nome: d.arquivo.name, nivel: "A", em: S.hoje(), por: u.nome }] : [],
      origem: { enviado_por: proprio ? u.pessoa : resp?.id || null, remetente: proprio ? u.nome : resp?.nome || u.nome, preenchido_por: u.nome,
        canal: "Ecorganiza", recebido_em: S.hoje(), arquivo: null, linha: null } });
    if (r.resultado === "ambiguo") throw new Error("Este mês veio duas vezes: escolha o envio que vale antes.");
  }

  // Depois de cada ação: resolvido? Na fila, vai para a próxima pendência; senão, o painel mostra o que ainda falta.
  function depoisDeAgir(chave, fila) {
    const itens = meus(), agora = itens.find(i => i.chave === chave), pend = pendentes(itens);
    if (agora?.st !== "ok") { E.app.aviso("Salvo. Este dado ainda tem o que conferir."); return E.app.atualizar(); }
    E.app.aviso("Conferido.");
    if (!fila) return E.app.atualizar();
    const pos = itens.indexOf(agora), prox = pend.find(i => itens.indexOf(i) > pos) || pend[0];
    E.app.ir(prox ? href(prox.chave, true) : "#revisar?pronto=1");
  }

  E.telas.revisar = {
    titulo: "Revisar",
    render(el) {
      const cfg = S.config(), q = C.query();
      if (!cfg) { el.innerHTML = C.vazio("Ainda não há dados", "A ESG Now importa a primeira planilha da empresa. Depois disso, os seus dados aparecem aqui."); return; }
      const itens = meus();
      if (!itens.length) { el.innerHTML = C.vazio("Nenhum dado no seu setor", "Peça ao gestor da empresa para liberar o seu acesso em Pessoas e acessos."); return; }
      const it = itens.find(i => i.chave === q.item) || null;
      el.classList.toggle("com-gaveta", Boolean(it));
      el.innerHTML = `${topoHTML(cfg, itens, q)}${gradeHTML(cfg, itens, q)}${it ? painelHTML(cfg, it, itens, q) : ""}`;

      el.onsubmit = e => {
        e.preventDefault();
        const form = e.target, d = Object.fromEntries(new FormData(form));
        try {
          if (form.dataset.acao === "preencher") preencher(cfg, it, d, e.submitter?.hasAttribute("data-zero"));
          if (form.dataset.acao === "corrigir") {
            S.corrigir(it.reg, Number(d.valor), d.unidade, "Corrigido no Ecorganiza");
            if (d.arquivo?.name) S.anexar(it.reg, d.arquivo.name, "A");
          }
          if (form.dataset.acao === "completar") S.receber({ unidade: it.unidade, fonte: it.fonte, periodo: it.periodo, evidencias: [], extras: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v).trim()])),
            origem: { ...it.reg.origem, remetente: S.usuario().nome } });
          S.reavaliar();
          depoisDeAgir(it.chave, q.fila);
        } catch (erro) { E.app.aviso(erro.message, "erro"); }
      };
      el.onchange = e => {
        if (!e.target.matches("[data-anexar]") || !e.target.files[0]) return;
        try { S.anexar(it.reg, e.target.files[0].name, "A"); depoisDeAgir(it.chave, q.fila); } catch (erro) { E.app.aviso(erro.message, "erro"); }
      };
      el.onclick = e => {
        const b = e.target.closest("button[data-acao]");
        if (!b) return;
        try {
          if (b.dataset.acao === "decidir") S.decidir(it.reg, b.dataset.regra, ACEITE[b.dataset.regra]?.[1] || "Conferido");
          if (b.dataset.acao === "estimativa") S.estimado(it.reg, "Aceito como estimativa: a conta do mês não está disponível");
          if (b.dataset.acao === "manter") S.manter(it.regs.find(x => x.id === b.dataset.id));
          depoisDeAgir(it.chave, q.fila);
        } catch (erro) { E.app.aviso(erro.message, "erro"); }
      };
    },
    // Foco: ao abrir um dado, o título do painel; ao fechar, a célula de onde ele veio.
    depois() {
      const q = C.query(), tela = document.getElementById("tela");
      if (q.pronto) window.scrollTo(0, 0);   // fim da fila: a faixa "Tudo conferido" fica à vista
      if (q.item && q.item !== ultimo) {
        const corpo = tela.querySelector(".g-corpo");
        if (corpo) corpo.scrollTop = 0;     // outro dado: o painel começa do topo
        tela.querySelector(".cel.sel")?.scrollIntoView({ block: "nearest", inline: "nearest" });
        document.getElementById("g-titulo")?.focus({ preventScroll: true });
      } else if (!q.item && ultimo) tela.querySelector(`.cel[data-chave="${CSS.escape(ultimo)}"]`)?.focus({ preventScroll: true });
      ultimo = q.item || null;
    }
  };
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && document.body.dataset.tela === "revisar" && C.query().item && !e.target.closest("details.menu")) E.app.ir("#revisar");
  });
})(Ecorganiza);
