// Casca da aplicação: entrada (sem sessão) ou a área de trabalho com menu lateral, e rotas por hash
// (#inicio, #dados?u=TAQ, #registro/REG-0017, #enviar/<chave>). O menu mostra só o que o perfil pode abrir.
(function (E) {
  const S = E.servicos.estado, T = E.telas, C = E.telas.comum, A = E.nucleo.acesso, $ = id => document.getElementById(id);
  const MENU = [
    { titulo: "", itens: [["inicio", "Visão geral"], ["dados", "Dados"], ["pendencias", "Pendências"], ["inventario", "Inventário", "inventario"], ["enviar", "Enviar dado"]] },
    { titulo: "Configurar", itens: [["importar", "Importar planilha"], ["empresa", "Empresa", "estrutura"], ["pessoas", "Pessoas e acessos", "pessoas"], ["fatores", "Fatores de emissão", "fatores"]] }
  ];
  const PERMISSAO = { inventario: "inventario", empresa: "estrutura", pessoas: "pessoas", fatores: "fatores" };
  let anterior = null, menuAberto = false;

  function rota() {
    const [nome, ...resto] = location.hash.slice(1).split("?")[0].split("/");
    return { nome: nome || "inicio", param: resto.join("/") };
  }

  function lateralHTML(u, atual) {
    const cfg = S.config(), semEmpresa = !cfg;
    const grupos = MENU.map(g => {
      const itens = g.itens.filter(([id, , p]) => (!p || C.pode(p)) && (!semEmpresa || id === "inicio" || id === "importar" || id === "fatores"));
      if (!itens.length) return "";
      return `${g.titulo ? `<p class="nav-titulo">${g.titulo}</p>` : ""}<ul>${itens.map(([id, nome]) => {
        const ativo = id === atual || (atual === "registro" && id === "dados");
        return `<li><a href="#${id}"${ativo ? ' aria-current="page"' : ""}>${nome}</a></li>`;
      }).join("")}</ul>`;
    }).join("");
    const empresa = u.papel === "analista"
      ? (S.empresas().length ? `<label class="campo campo-empresa">Empresa<select data-empresa>${C.opcoes(S.empresas().map(c => [c.empresa.id, c.empresa.nome]), cfg?.empresa.id)}</select></label>
          <a class="nova-empresa" href="#importar">Nova empresa a partir de planilha</a>` : `<p class="empresa-nome nota">Nenhuma empresa ainda</p>`)
      : `<p class="empresa-nome">${C.esc(cfg?.empresa.nome || "")}</p>`;
    return `<aside class="lateral${menuAberto ? " aberta" : ""}">
      <div class="lateral-topo"><a class="lateral-marca" href="#inicio">${C.marca(26)}<span translate="no">Ecorganiza</span></a>
        <button class="btn-menu" data-menu aria-expanded="${menuAberto}" aria-controls="nav-principal">Menu</button></div>
      <div class="lateral-corpo">
        ${empresa}
        <nav id="nav-principal" aria-label="Principal">${grupos}</nav>
        <div class="lateral-usuario"><span class="avatar" aria-hidden="true">${C.esc(u.nome[0])}</span>
          <div><strong>${C.esc(u.nome)}</strong><span>${u.papel === "analista" ? C.esc(u.setor) : `${A.PAPEIS[u.papel]}${u.setor ? `, ${C.esc(u.setor)}` : ""}`}</span></div>
          <button class="btn-quieto" data-sair>Sair</button></div>
      </div>
    </aside>`;
  }

  function atualizar() {
    const u = S.usuario(), raiz = $("raiz");
    if (!u) {
      document.body.dataset.tela = "entrar";
      raiz.innerHTML = `<main id="tela" tabindex="-1"></main>`;
      T.entrar.render($("tela"));
      document.title = "Entrar | Ecorganiza";
      return;
    }
    let { nome, param } = rota();
    if (!T[nome] || T[nome].publica || (PERMISSAO[nome] && !C.pode(PERMISSAO[nome]))) nome = "inicio";
    document.body.dataset.tela = nome;
    raiz.innerHTML = `<button class="pular" data-pular>Pular para o conteúdo</button><div class="app">${lateralHTML(u, nome)}<main id="tela" tabindex="-1"></main></div>`;
    T[nome].render($("tela"), param);
    document.title = `${T[nome].titulo} | Ecorganiza`;
    if (location.hash !== anterior) { window.scrollTo(0, 0); if (anterior !== null) $("tela").focus({ preventScroll: true }); anterior = location.hash; }
  }

  function aviso(msg, tipo = "ok") {
    const div = document.createElement("div");
    div.className = `aviso aviso-${tipo}`;
    div.setAttribute("role", tipo === "erro" ? "alert" : "status");
    div.textContent = msg;
    $("avisos").append(div);
    setTimeout(() => div.remove(), tipo === "erro" ? 9000 : 5000);
  }
  const ir = h => { menuAberto = false; if (location.hash === h) atualizar(); else location.hash = h; };

  E.app = { atualizar, aviso, ir };
  window.addEventListener("hashchange", () => { menuAberto = false; atualizar(); });
  window.addEventListener("error", ev => aviso(`Algo deu errado: ${ev.message}`, "erro"));
  window.addEventListener("unhandledrejection", ev => aviso(`Algo deu errado: ${ev.reason?.message || ev.reason}`, "erro"));
  document.addEventListener("change", e => { if (e.target.matches("[data-empresa]")) { S.trocarEmpresa(e.target.value); ir("#inicio"); } });
  document.addEventListener("click", e => {
    if (e.target.closest("[data-sair]")) { S.sair(); location.hash = ""; atualizar(); }
    if (e.target.closest("[data-pular]")) $("tela").focus();
    if (e.target.closest("[data-menu]")) { menuAberto = !menuAberto; atualizar(); }
  });
  S.reavaliar();
  atualizar();
})(Ecorganiza);
