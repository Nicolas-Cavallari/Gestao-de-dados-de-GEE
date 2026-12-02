// Passo 3, exportar: a planilha padronizada que entra na plataforma da ESG Now, com a prévia das abas como no Excel.
// As emissões ficam aqui, discretas: o cálculo só abre quando todo dado vencido está conferido (portão G1–G7).
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, P = E.nucleo.portao, K = E.nucleo.calculo, X = E.servicos.exportacao;
  const esc = C.esc, MOSTRA = 14, MESCLA = new Set(["titulo", "subtitulo", "nota", "grupo"]);
  let abaAberta = 0;

  const letra = i => (i >= 26 ? letra(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
  const texto = (v, c) => v == null || v === "" ? "" : c?.formato === "mes" && /^\d{4}-\d{2}$/.test(v) ? N.nomeMes(v) : typeof v === "number" ? N.fmt(v) : String(v);

  // A prévia desenha as mesmas abas que vão no arquivo (exportacao.pastaDeTrabalho), com as primeiras linhas de cada uma.
  function linhaHTML(l, n, aba) {
    const num = `<th scope="row">${n}</th>`, cols = aba.colunas.length;
    if (l.tipo === "vazia") return `<tr class="x-vazia">${num}<td colspan="${cols}"></td></tr>`;
    if (MESCLA.has(l.tipo) && l.valores.length === 1) return `<tr class="x-${l.tipo}">${num}<td colspan="${cols}">${esc(l.valores[0])}</td></tr>`;
    return `<tr class="x-${l.tipo}">${num}${aba.colunas.map((c, i) => {
      const bruto = l.valores[i], cel = bruto && typeof bruto === "object" ? bruto : { v: bruto }, fundo = cel.fundo || l.fundo;
      const cls = [l.tipo !== "cabecalho" && (typeof cel.v === "number" || c.formato === "mes") ? "x-num" : "", fundo ? `x-${fundo}` : ""].filter(Boolean).join(" ");
      return `<td${cls ? ` class="${cls}"` : ""}>${esc(texto(cel.v, c))}</td>`;
    }).join("")}</tr>`;
  }

  function previaHTML(abas) {
    const aba = abas[Math.min(abaAberta, abas.length - 1)], linhas = aba.linhas.slice(0, MOSTRA), resto = aba.linhas.length - linhas.length;
    return `<figure class="excel">
      <figcaption class="excel-barra">${C.icone("planilha", 18)}<span>${esc(X.nomeArquivo())}</span></figcaption>
      <div class="excel-folha" data-manter-rolagem><table>
        <colgroup><col class="excel-n">${aba.colunas.map(c => `<col style="width:${Math.round(c.largura * 7.4)}px">`).join("")}</colgroup>
        <thead><tr><th></th>${aba.colunas.map((c, i) => `<th scope="col">${letra(i)}</th>`).join("")}</tr></thead>
        <tbody>${linhas.map((l, i) => linhaHTML(l, i + 1, aba)).join("")}</tbody></table>
        ${resto > 0 ? `<p class="excel-mais">e mais ${resto} ${resto === 1 ? "linha" : "linhas"}</p>` : ""}</div>
      <div class="excel-abas">${abas.map((a, i) => `<button type="button" data-aba="${i}" data-cor="${a.cor || ""}" aria-pressed="${a === aba}">${esc(a.nome)}</button>`).join("")}</div>
    </figure>`;
  }

  function emissoesHTML(cfg, v, calc, emDia) {
    const titulo = `<h2>Emissões</h2>`;
    if (!v) return `<section class="exp-calc">${titulo}<p>O cálculo abre depois do prazo do primeiro mês.</p></section>`;
    const periodo = `${N.nomeMes(v.de)} a ${N.nomeMes(v.ate)}`;
    if (emDia) {
      const r = calc.resultado, total = r.total || 1;
      return `<section class="exp-calc">${titulo}
        <p class="calc-total"><span class="num">${N.fmt(r.total, 2)}</span> tCO₂e <span>de ${periodo}</span></p>
        <div class="calc-barra" aria-hidden="true">${Object.entries(r.porEscopo).map(([e, t]) => `<span class="esc-${e}" style="width:${(t / total * 100).toFixed(2)}%"></span>`).join("")}</div>
        <ul class="calc-escopos">${Object.entries(r.porEscopo).map(([e, t]) => `<li><span class="amostra esc-${e}"></span>Escopo ${e}<span class="num">${N.fmt(t, 2)}</span></li>`).join("")}</ul>
        <p class="nota">${r.demonstrativo ? "Com fatores demonstrativos: não é o resultado oficial do inventário. " : ""}A aba Emissões vai junto na planilha.</p></section>`;
    }
    if (!v.ok) {
      const g6 = v.criterios.find(c => c.id === "G6"), faltam = v.criterios.filter(c => c.id !== "G6").reduce((n, c) => n + c.falhas.length, 0);
      return `<section class="exp-calc travado">${titulo}
        ${faltam ? `<p>Abre quando todos os dados de ${periodo} estiverem conferidos. ${faltam === 1 ? "Falta 1" : `Faltam ${faltam}`}.</p>` : ""}
        ${g6.ok ? "" : `<p>Faltam fatores de emissão: ${esc(g6.falhas.map(f => f.msg.replace(/^Sem fator para /, "")).join("; "))}.</p>${C.pode("fatores") ? `<a class="btn" href="#fatores">Ver fatores</a>` : ""}`}</section>`;
    }
    return `<section class="exp-calc">${titulo}
      <p>${calc ? "Os dados mudaram depois do último cálculo." : `Todos os dados de ${periodo} estão conferidos.`}</p>
      ${C.pode("calcular") ? `<button type="button" class="btn" data-acao="calcular">${calc ? "Calcular de novo" : "Calcular emissões"}</button>` : `<p class="nota">A ESG Now calcula as emissões.</p>`}</section>`;
  }

  E.telas.exportar = {
    titulo: "Exportar",
    render(el) {
      const cfg = S.config();
      if (!cfg) { el.innerHTML = C.vazio("Nada para exportar ainda", "Importe a planilha da empresa primeiro.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const itens = S.itens().filter(C.alcanca), ok = itens.filter(i => i.st === "ok").length, pend = itens.filter(i => C.PENDENTE.has(i.st));
      const ate = M.ultimoMesVencido(cfg, S.hoje()), fatores = S.fatores();
      const v = ate ? P.verificar({ config: cfg, catalogo: S.catalogo(), registros: S.registros(), fatores, de: cfg.inventario.periodo[0], ate }) : null;
      const ass = v && K.assinatura(v.aprovados, fatores), ultimo = S.ultimoCalculo();
      const calc = v && ultimo && ultimo.de === v.de && ultimo.ate === v.ate ? ultimo : null, emDia = Boolean(calc && v.ok && calc.assinatura === ass);
      const fila = pend.length ? C.comQuery("revisar", { item: pend[0].chave, fila: "1" }) : "";
      el.innerHTML = `
        <header class="exp-topo">
          <div><h1>${pend.length ? "Quase pronta" : "Pronta para a ESG Now"}</h1>
            <p>${pend.length ? `${ok} dados conferidos vão na planilha. ${pend.length === 1 ? "A pendência vai" : `As ${pend.length} pendências vão`} numa aba à parte até ${pend.length === 1 ? "ser resolvida" : "serem resolvidas"}.`
              : `${ok} dados conferidos e padronizados, um por linha, com o cabeçalho na linha 1.`}</p></div>
          <div class="exp-acoes">${pend.length
            ? `<button type="button" class="btn" data-acao="baixar">${C.icone("baixar", 18)}Baixar assim mesmo</button><a class="btn btn-primario btn-grande" href="${fila}">Resolver ${pend.length} ${pend.length === 1 ? "pendência" : "pendências"}</a>`
            : `<button type="button" class="btn btn-primario btn-grande" data-acao="baixar">${C.icone("baixar")}Baixar planilha</button>`}</div>
        </header>
        ${previaHTML(X.pastaDeTrabalho({ calculo: emDia ? calc : null }))}
        ${emissoesHTML(cfg, v, calc, emDia)}`;
      el.onclick = e => {
        const aba = e.target.closest("[data-aba]"), b = e.target.closest("[data-acao]");
        if (aba) { abaAberta = Number(aba.dataset.aba); return E.app.atualizar(); }
        if (!b) return;
        try {
          if (b.dataset.acao === "baixar") { X.baixar({ calculo: emDia ? calc : null }); E.app.aviso(`Planilha baixada: ${X.nomeArquivo()}.`); }
          if (b.dataset.acao === "calcular") {
            S.salvarCalculo({ em: new Date().toISOString(), de: v.de, ate: v.ate, assinatura: ass, resultado: K.calcular({ catalogo: S.catalogo(), fatores, aprovados: v.aprovados }) });
            E.app.aviso("Emissões calculadas. A aba Emissões entra na planilha.");
            E.app.atualizar();
          }
        } catch (erro) { E.app.aviso(erro.message, "erro"); }
      };
    }
  };
})(Ecorganiza);
