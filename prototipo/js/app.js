// Casca da aplicação: a entrada (sem sessão) ou a barra com os três passos (importar, revisar, exportar) e a tela do passo.
// Rotas por hash: #importar, #revisar?item=<chave>, #exportar e as configurações (#empresa, #pessoas, #fatores).
(function (E) {
  const S = E.servicos.estado, T = E.telas, C = E.telas.comum, A = E.nucleo.acesso, $ = id => document.getElementById(id);
  const PERMISSAO = { importar: "importar", exportar: "inventario", empresa: "estrutura", pessoas: "pessoas", fatores: "fatores" };
  const CONFIG = [["empresa", "Empresa e unidades"], ["pessoas", "Pessoas e acessos"], ["fatores", "Fatores de emissão"]];
  let anterior = null;

  function rota() {
    const [nome, ...resto] = location.hash.slice(1).split("?")[0].split("/");
    return { nome, param: resto.join("/") };
  }
  const padrao = () => !S.config() && C.pode("importar") ? "importar" : "revisar";

  // Os três passos: o atual em cobalto, os feitos com ✓, a contagem do que falta resolver no passo 2.
  function passosHTML(atual) {
    const cfg = S.config(), pend = cfg ? S.itens().filter(C.alcanca).filter(i => C.PENDENTE.has(i.st)).length : 0;
    const passos = [
      { id: "importar", nome: "Importar", feito: Boolean(cfg), mostra: C.pode("importar") },
      { id: "revisar", nome: "Revisar", feito: Boolean(cfg) && !pend, conta: pend, livre: Boolean(cfg), mostra: true },
      { id: "exportar", nome: "Exportar", livre: Boolean(cfg), mostra: C.pode("inventario") }
    ].filter(p => p.mostra);
    if (passos.length < 2) return "";
    return `<nav class="passos" aria-label="Passos"><ol>${passos.map((p, i) => {
      const dentro = `<span class="passo-n" aria-hidden="true">${p.feito && p.id !== atual ? C.icone("ok", 16) : i + 1}</span><span class="passo-nome">${p.nome}</span>${p.conta ? `<span class="passo-conta" aria-label="${p.conta} para resolver">${p.conta}</span>` : ""}`;
      const classe = `passo${p.id === atual ? " atual" : ""}${p.feito ? " feito" : ""}`;
      return `<li>${p.livre === false ? `<span class="${classe} travado" aria-disabled="true">${dentro}</span>`
        : `<a class="${classe}" href="#${p.id}"${p.id === atual ? ' aria-current="step"' : ""}>${dentro}</a>`}</li>`;
    }).join("")}</ol></nav>`;
  }

  function barraHTML(u, atual) {
    const cfg = S.config(), config = CONFIG.filter(([id]) => C.pode(PERMISSAO[id]));
    const empresa = u.papel === "analista" && S.empresas().length
      ? `<label class="barra-empresa"><span class="sr">Empresa</span><select data-empresa>${C.opcoes(S.empresas().map(c => [c.empresa.id, c.empresa.nome]), cfg?.empresa.id)}</select></label>`
      : cfg ? `<span class="barra-empresa-nome">${C.esc(cfg.empresa.nome)}</span>` : "";
    return `<header class="barra">
      <a class="barra-marca" href="#${padrao()}">${C.marca(24)}<span translate="no">Ecorganiza</span></a>
      ${passosHTML(atual)}
      <div class="barra-dir">
        ${empresa}
        ${cfg && config.length ? `<details class="menu"><summary class="btn-icone" aria-label="Configurações" title="Configurações">${C.icone("ajustes")}</summary>
          <div class="menu-caixa">${config.map(([id, nome]) => `<a href="#${id}"${id === atual ? ' aria-current="page"' : ""}>${nome}</a>`).join("")}
          ${u.papel === "analista" ? `<a href="#importar">Nova empresa a partir de planilha</a>` : ""}</div></details>` : ""}
        <details class="menu"><summary class="avatar" aria-label="Conta de ${C.esc(u.nome)}" title="${C.esc(u.nome)}">${C.esc(u.nome[0])}</summary>
          <div class="menu-caixa"><p class="menu-quem"><strong>${C.esc(u.nome)}</strong><span>${u.papel === "analista" ? C.esc(u.setor) : `${A.PAPEIS[u.papel]}${u.setor ? `, ${C.esc(u.setor)}` : ""}`}</span></p>
          <button class="menu-sair" data-sair>${C.icone("sair", 18)}Sair</button></div></details>
      </div>
    </header>`;
  }

  function atualizar() {
    const u = S.usuario(), raiz = $("raiz");
    if (!u) {
      document.body.dataset.tela = "entrar";
      raiz.innerHTML = `<main id="tela" tabindex="-1"></main>`;
      T.entrar.render($("tela"));
      document.title = "Entrar | Ecorganiza";
      anterior = "entrar";
      return;
    }
    let { nome, param } = rota();
    if (!T[nome] || T[nome].publica || (PERMISSAO[nome] && !C.pode(PERMISSAO[nome]))) nome = padrao();
    // Mesma tela (só mudou o item aberto ou um filtro): guarda a rolagem da página e da grade.
    const mesma = nome === anterior, rolagens = mesma ? [...document.querySelectorAll("[data-manter-rolagem]")].map(el => [el.scrollLeft, el.scrollTop]) : [], y = window.scrollY;
    document.body.dataset.tela = nome;
    raiz.innerHTML = `<button class="pular" data-pular>Pular para o conteúdo</button>${barraHTML(u, nome)}<main id="tela" tabindex="-1"></main>`;
    T[nome].render($("tela"), param);
    document.title = `${T[nome].titulo} | Ecorganiza`;
    if (mesma) {
      document.querySelectorAll("[data-manter-rolagem]").forEach((el, i) => { if (rolagens[i]) [el.scrollLeft, el.scrollTop] = rolagens[i]; });
      window.scrollTo(0, y);
    } else {
      window.scrollTo(0, 0);
      if (anterior !== null) $("tela").focus({ preventScroll: true });
    }
    anterior = nome;
    T[nome].depois?.();
  }

  function aviso(msg, tipo = "ok") {
    const div = document.createElement("div");
    div.className = `aviso aviso-${tipo}`;
    div.setAttribute("role", tipo === "erro" ? "alert" : "status");
    div.textContent = msg;
    if (tipo !== "erro") $("avisos").querySelectorAll(".aviso:not(.aviso-erro)").forEach(a => a.remove());   // só o aviso mais recente
    $("avisos").append(div);
    setTimeout(() => div.remove(), tipo === "erro" ? 9000 : 4000);
  }
  const ir = h => { if (location.hash === h) atualizar(); else location.hash = h; };

  E.app = { atualizar, aviso, ir };
  window.addEventListener("hashchange", atualizar);
  window.addEventListener("error", ev => aviso(`Algo deu errado: ${ev.message}`, "erro"));
  window.addEventListener("unhandledrejection", ev => aviso(`Algo deu errado: ${ev.reason?.message || ev.reason}`, "erro"));
  document.addEventListener("change", e => { if (e.target.matches("[data-empresa]")) { S.trocarEmpresa(e.target.value); ir("#revisar"); } });
  document.addEventListener("click", e => {
    for (const m of document.querySelectorAll("details.menu[open]")) if (!m.contains(e.target) || e.target.closest(".menu-caixa a")) m.open = false;
    if (e.target.closest("[data-sair]")) { S.sair(); anterior = null; location.hash = ""; atualizar(); }
    if (e.target.closest("[data-pular]")) $("tela").focus();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") for (const m of document.querySelectorAll("details.menu[open]")) m.open = false; });
  S.reavaliar();
  atualizar();
})(Ecorganiza);
