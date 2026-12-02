// Passo 1, importar: escolher o arquivo e conferir, numa tela só, como ele foi lido (o que cada coluna traz)
// e o que foi encontrado (unidades, tipos de dado, pessoas, meses). Nada é gravado antes de "Organizar".
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, N = E.nucleo.normalizacao, ES = E.nucleo.estrutura, I = E.servicos.importacao;
  const ESCOPOS = [["0", "Fora do inventário"], ["1", "Escopo 1"], ["2", "Escopo 2"], ["3", "Escopo 3"]];
  const letra = j => String.fromCharCode(65 + (j % 26)).padStart(j >= 26 ? 2 : 1, "A");
  let r = null;   // rascunho: { leitura, mapa, proposta, destino } ou { erro }

  function definir(obj, caminho, valor) {
    const partes = caminho.split(".");
    partes.slice(0, -1).reduce((o, k) => o[k], obj)[partes.at(-1)] = valor;
  }

  // Estrutura proposta a partir do mapa de colunas. A planilha é de uma empresa já cadastrada? Os dados vão para ela.
  function propor() {
    r.proposta = null;
    if (ES.faltamObrigatorios(r.mapa).length) return;
    const op = { arquivo: r.leitura.arquivo, textos: r.leitura.textos };
    const detectada = ES.inferirEstrutura(r.leitura.linhas, r.mapa, S.catalogo(), op);
    const igual = S.empresas().find(c => c.empresa.id === N.slug(detectada.empresa.nome));
    if (igual && C.pode("criarEmpresa")) S.trocarEmpresa(igual.empresa.id);
    const cfg = S.config();
    // Planilha sem o nome da empresa (o nome sai do arquivo): se as unidades são as da empresa aberta, é atualização dela.
    const conhecidas = cfg ? detectada.unidades.filter(u => N.resolver(cfg.unidades, u.texto)).length : 0;
    const mesma = conhecidas > 0 && conhecidas >= detectada.unidades.length / 2;
    r.destino = r.destino && cfg && C.pode("criarEmpresa") && !igual ? r.destino : !cfg ? "nova" : igual || mesma || !C.pode("criarEmpresa") ? "atual" : "nova";
    r.proposta = r.destino === "atual" ? ES.inferirEstrutura(r.leitura.linhas, r.mapa, S.catalogo(), { ...op, apelidos: cfg.apelidos_fontes }) : detectada;
    if (r.destino === "atual") r.proposta.eventos = r.proposta.eventos.filter(ev => !cfg.eventos.some(x => x.descricao === ev.descricao && x.de === ev.de));
  }

  async function abrir(arquivo) {
    try {
      const leitura = await I.lerArquivo(arquivo);
      r = { leitura, mapa: { ...leitura.mapa } };
      propor();
    } catch (erro) { r = { erro: erro.message }; }
    E.app.atualizar();
  }

  // Desenho do que o passo faz: a planilha bagunçada vira a grade organizada.
  const arte = () => `<svg class="soltar-arte" viewBox="0 0 236 84" aria-hidden="true">
    <rect x="1" y="6" width="70" height="76" rx="6" class="a-folha"/>
    ${[18, 30, 42, 54, 66].map((y, i) => `<rect x="10" y="${y}" width="${[44, 30, 50, 24, 38][i]}" height="5" rx="2.5" class="a-texto"/>`).join("")}
    <path d="M88 44h44m-9-8 9 8-9 8" class="a-seta"/>
    ${[0, 1, 2].flatMap(l => [0, 1, 2, 3, 4].map(c => {
      const st = l === 1 && c === 3 ? "a-alerta" : l === 2 && c === 1 ? "a-falta" : "a-ok";
      return `<rect x="${150 + c * 17}" y="${17 + l * 19}" width="13" height="13" rx="3" class="${st}"/>`;
    })).join("")}
  </svg>`;

  function escolherHTML() {
    const cfg = S.config(), imps = S.importacoes().slice(-3).reverse();
    return `<section class="imp-inicio">
      <h1>${cfg ? "Importar planilha" : "Comece pela planilha da empresa"}</h1>
      <p class="imp-sub">${cfg ? `Uma planilha nova de ${C.esc(cfg.empresa.nome)} atualiza a tabela sem duplicar. A de outra empresa cria a empresa dela.`
        : "O Ecorganiza lê as colunas, organiza tudo por unidade, tipo de dado e mês e mostra o que falta."}</p>
      <label class="soltar" data-soltar>
        <input type="file" accept=".xlsx,.xls,.csv" class="sr" data-acao="arquivo">
        ${arte()}
        <strong>Arraste a planilha aqui</strong>
        <span>ou clique para escolher (Excel ou CSV, com qualquer nome de coluna)</span>
      </label>
      ${r?.erro ? `<p class="erro-campo" role="alert">${C.esc(r.erro)}</p>` : ""}
      ${imps.length ? `<div class="imp-antes"><h2>Importadas antes</h2><ul>${imps.map(i => `<li>${C.icone("planilha", 18)}<span><strong>${C.esc(i.arquivo)}</strong>
        <span class="nota">${C.dataHora(i.em)}: ${i.criados} novos${i.atualizados ? `, ${i.atualizados} atualizados` : ""}${i.sem_alteracao ? `, ${i.sem_alteracao} iguais` : ""}</span></span></li>`).join("")}</ul></div>`
        : `<p class="nota imp-demo">Para testar, use as planilhas da pasta <span class="mono">demo</span>.</p>`}
    </section>`;
  }

  // A planilha como chegou: cabeçalho, as três primeiras linhas e, embaixo de cada coluna, o que ela traz.
  function colunasHTML() {
    const { leitura, mapa } = r, faltam = ES.faltamObrigatorios(mapa), campoDa = h => Object.keys(mapa).find(k => mapa[k] === h) || "";
    const mostra = (h, v) => mapa.recebido_em === h && typeof v === "number" ? C.dataBR(N.lerData(v)) : v;
    return `<section class="imp-bloco">
      <h2>O que cada coluna traz</h2>
      ${faltam.length ? `<p class="erro-campo" role="alert">Escolha a coluna de: ${faltam.map(c => c.rotulo.toLowerCase()).join(", ")}.</p>` : ""}
      <div class="folha-rolagem" data-manter-rolagem><table class="folha folha-leitura">
        <thead><tr class="letras"><th></th>${leitura.cabecalhos.map((_, j) => `<th scope="col">${letra(j)}</th>`).join("")}</tr>
          <tr class="cab"><th>${leitura.linhaCabecalho}</th>${leitura.cabecalhos.map(h => `<th scope="col">${C.esc(h)}</th>`).join("")}</tr></thead>
        <tbody><tr class="vira"><th><span class="sr">Vira</span></th>${leitura.cabecalhos.map(h => { const c = campoDa(h); return `<td>
          <select class="tag${c ? " tag-sim" : ""}" data-coluna="${C.esc(h)}" aria-label="O que a coluna ${C.esc(h)} traz">${C.opcoes([["", "Não usar"], ...ES.CAMPOS.map(x => [x.id, x.rotulo])], c)}</select></td>`; }).join("")}</tr>
          ${leitura.linhas.slice(0, 3).map(l => `<tr><th>${l.__linha}</th>${leitura.cabecalhos.map(h => `<td class="${campoDa(h) ? "" : "apagada"}">${C.esc(mostra(h, l[h]))}</td>`).join("")}</tr>`).join("")}
        </tbody></table></div>
    </section>`;
  }

  function opcoesTipo(sel) {
    const grupos = {};
    for (const f of S.catalogo()) (grupos[f.escopo ? `Escopo ${f.escopo}` : "Fora do inventário"] ||= []).push(f);
    return Object.entries(grupos).map(([g, fs]) => `<optgroup label="${g}">${C.opcoes(fs.map(f => [f.id, f.nome]), sel)}</optgroup>`).join("")
      + `<optgroup label="Outros">${C.opcoes([[ES.NOVO, "Criar tipo novo"], [ES.IGNORAR, "Ignorar estas linhas"]], sel)}</optgroup>`;
  }

  function achadosHTML() {
    const cfg = S.config(), p = r.proposta, nova = r.destino === "nova", cat = S.catalogo();
    const conhecido = t => !nova && (cfg.apelidos_fontes?.[N.chaveTexto(t.texto)] || N.resolver(cat, t.texto));
    const unidades = nova ? p.unidades : p.unidades.filter(u => !N.resolver(cfg.unidades, u.texto));
    const tipos = p.tipos.filter(t => !conhecido(t)), pessoas = nova ? p.pessoas : p.pessoas.filter(x => !N.resolver(cfg.pessoas, x.texto));
    const meses = [...new Set(r.leitura.linhas.map(l => N.lerPeriodo(l[r.mapa.periodo])).filter(Boolean))].sort();
    const idx = (lista, x) => lista.indexOf(x);
    const vazioNovo = texto => `<p class="nota">${texto}</p>`;
    return `<section class="imp-bloco">
      <div class="imp-bloco-topo"><h2>O que encontramos</h2>
        ${C.pode("criarEmpresa") && S.empresas().length && !S.empresas().some(c => c.empresa.id === N.slug(p.empresa.nome) && r.destino === "atual") ? `<div class="destino" role="radiogroup" aria-label="Para onde vão os dados">
          <label><input type="radio" name="destino" value="nova"${nova ? " checked" : ""}> Empresa nova</label>
          <label><input type="radio" name="destino" value="atual"${nova ? "" : " checked"}> Juntar a ${C.esc(cfg.empresa.nome)}</label></div>` : ""}</div>
      <div class="achados">
        <div class="achado achado-empresa">
          ${nova ? `<label class="empresa-campo"><span>Empresa</span><input data-p="empresa.nome" value="${C.esc(p.empresa.nome)}" autocomplete="organization" spellcheck="false"></label>
            <p class="nota">Ano-base ${C.esc(p.ano)}. Cada pessoa da planilha ganha uma conta e vê só o que ela envia.</p>`
            : `<p class="empresa-campo"><span>Empresa</span><strong>${C.esc(cfg.empresa.nome)}</strong></p><p class="nota">Os dados entram na tabela que já existe.</p>`}
        </div>
        <div class="achado">
          <p class="achado-n">${C.icone("unidade", 22)}<strong>${unidades.length}</strong> ${nova ? "unidades" : unidades.length === 1 ? "unidade nova" : "unidades novas"}</p>
          ${unidades.length ? `<ul class="chips">${unidades.map(u => `<li><input class="chip-edit" data-p="unidades.${idx(p.unidades, u)}.nome" value="${C.esc(u.nome)}" aria-label="Nome da unidade ${C.esc(u.texto)}" autocomplete="off" spellcheck="false" size="${Math.max(6, u.nome.length)}"></li>`).join("")}</ul>` : vazioNovo("Todas já conhecidas.")}
        </div>
        <div class="achado">
          <p class="achado-n">${C.icone("tipo", 22)}<strong>${tipos.length}</strong> ${nova ? "tipos de dado" : tipos.length === 1 ? "tipo novo" : "tipos novos"}</p>
          ${tipos.length ? `<ul class="tipos">${tipos.map(t => { const i = idx(p.tipos, t), novo = t.destino === ES.NOVO; return `<li class="${novo ? "revisar" : ""}">
            <span class="tipo-orig">${C.esc(t.texto)}${novo ? `<span class="nota"> não reconhecido</span>` : ""}</span>
            <select class="tag tag-sim" data-p="tipos.${i}.destino" data-recarrega aria-label="Tipo de dado para ${C.esc(t.texto)}">${opcoesTipo(t.destino)}</select>
            ${novo ? `<div class="novo-tipo"><label class="campo">Nome<input data-p="tipos.${i}.novo.nome" value="${C.esc(t.novo.nome)}" autocomplete="off"></label>
              <label class="campo">Unidade<input data-p="tipos.${i}.novo.unidade_padrao" value="${C.esc(t.novo.unidade_padrao)}" autocomplete="off" spellcheck="false"></label>
              <label class="campo">Entra como<select data-p="tipos.${i}.novo.escopo">${C.opcoes(ESCOPOS, String(t.novo.escopo))}</select></label></div>` : ""}</li>`; }).join("")}</ul>` : vazioNovo("Todos já conhecidos.")}
        </div>
        <div class="achado">
          <p class="achado-n">${C.icone("pessoa", 22)}<strong>${pessoas.length}</strong> ${nova ? "pessoas" : pessoas.length === 1 ? "pessoa nova" : "pessoas novas"}</p>
          ${pessoas.length ? `<ul class="pessoas-achadas">${pessoas.map(x => { const i = idx(p.pessoas, x); return `<li class="${x.ativo ? "" : "inativa"}">
            <span class="avatar mini" aria-hidden="true">${C.esc(x.nome[0] || "?")}</span><strong>${C.esc(x.nome)}</strong>
            <input class="chip-edit" data-p="pessoas.${i}.setor" value="${C.esc(x.setor)}" placeholder="setor" aria-label="Setor de ${C.esc(x.nome)}" autocomplete="off" size="${Math.max(6, x.setor.length)}">
            <label class="interruptor mini"><input type="checkbox" data-p="pessoas.${i}.ativo"${x.ativo ? " checked" : ""}> ${x.ativo ? "ativa" : "saiu"}</label>
            ${!x.ativo && x.motivo ? `<span class="nota motivo">${C.esc(x.motivo)}</span>` : ""}</li>`; }).join("")}</ul>` : vazioNovo("Todas já conhecidas.")}
        </div>
        <div class="achado">
          <p class="achado-n">${C.icone("mes", 22)}<strong>${meses.length}</strong> ${meses.length === 1 ? "mês" : "meses"}</p>
          <p>${meses.length ? `${N.nomeMes(meses[0])} a ${N.nomeMes(meses.at(-1))}` : ""}</p>
          ${p.eventos.map((ev, i) => `<label class="interruptor bloco"><input type="checkbox" data-p="eventos.${i}.aceito"${ev.aceito ? " checked" : ""}>
            <span>${C.esc(ev.descricao)}, ${C.dataBR(ev.de)} a ${C.dataBR(ev.ate)}<span class="nota">Achado na observação “${C.esc(ev.citacao)}”. Explica o consumo baixo do mês.</span></span></label>`).join("")}
        </div>
      </div>
    </section>`;
  }

  function confirmarHTML() {
    const p = r.proposta, nova = r.destino === "nova";
    return `<header class="imp-topo">
        <h1>Confira como lemos a planilha</h1>
        <p class="arquivo">${C.icone("planilha", 20)}<strong>${C.esc(r.leitura.arquivo)}</strong><span>aba ${C.esc(r.leitura.aba)}, ${r.leitura.linhas.length} linhas</span>
          <button class="btn-quieto" data-clique="trocar">Trocar arquivo</button></p>
      </header>
      ${colunasHTML()}
      ${p ? achadosHTML() : ""}
      <div class="imp-acao">
        <p>${p ? `${p.linhas} linhas vão ser organizadas por unidade, tipo de dado e mês${nova ? ` na empresa <strong>${C.esc(p.empresa.nome)}</strong>` : ""}.` : "Escolha as colunas que faltam para continuar."}</p>
        <button class="btn btn-primario btn-grande" data-clique="importar"${p ? "" : " disabled"}>Organizar ${p ? p.linhas : ""} linhas</button>
      </div>`;
  }

  E.telas.importar = {
    titulo: "Importar planilha",
    render(el) {
      el.innerHTML = r?.leitura ? confirmarHTML() : escolherHTML();
      const zona = el.querySelector("[data-soltar]");
      if (zona) {
        zona.ondragover = e => { e.preventDefault(); zona.classList.add("sobre"); };
        zona.ondragleave = () => zona.classList.remove("sobre");
        zona.ondrop = e => { e.preventDefault(); zona.classList.remove("sobre"); if (e.dataTransfer.files[0]) abrir(e.dataTransfer.files[0]); };
      }
      el.onchange = e => {
        const t = e.target;
        if (t.dataset.acao === "arquivo" && t.files[0]) return abrir(t.files[0]);
        if (t.dataset.coluna !== undefined) {   // a coluna passa a trazer outro campo (cada campo vem de uma coluna só)
          for (const k of Object.keys(r.mapa)) if (r.mapa[k] === t.dataset.coluna) delete r.mapa[k];
          if (t.value) r.mapa[t.value] = t.dataset.coluna;
          propor();
          return E.app.atualizar();
        }
        if (t.name === "destino") { r.destino = t.value; propor(); return E.app.atualizar(); }
        if (t.dataset.p) { definir(r.proposta, t.dataset.p, t.type === "checkbox" ? t.checked : t.value); if (t.dataset.recarrega !== undefined || t.type === "checkbox") E.app.atualizar(); }
      };
      el.oninput = e => { if (e.target.dataset.p && e.target.type !== "checkbox" && e.target.tagName !== "SELECT") definir(r.proposta, e.target.dataset.p, e.target.value); };
      el.onclick = e => {
        const b = e.target.closest("[data-clique]");
        if (!b) return;
        if (b.dataset.clique === "trocar") { r = null; return E.app.atualizar(); }
        if (b.dataset.clique === "importar") {
          try {
            if (r.destino === "nova") S.criarEmpresa(ES.aplicar(r.proposta));
            else S.alterarEmpresa(c => { const nova = ES.aplicar(r.proposta, c); for (const k of Object.keys(c)) delete c[k]; Object.assign(c, nova); }, "importar");
            I.importarLinhas(r.leitura, { mapa: r.mapa, premissa: r.proposta.premissa });
            r = null;
            E.app.ir("#revisar?importado=1");
          } catch (erro) { E.app.aviso(erro.message, "erro"); }
        }
      };
    }
  };
})(Ecorganiza);
