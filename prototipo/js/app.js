// Casca da aplicação: cabeçalho (empresa e "ver como"), abas e rotas por hash (#painel, #registro/REG-0017, #envio/<chave>).
// "Ver como" substitui o login no protótipo: muda só o que cada perfil vê e pode fazer.
(function (E) {
  const S = E.servicos.estado, T = E.telas, $ = id => document.getElementById(id);
  const ABAS = ["configuracao", "matriz", "envio", "importar", "painel", "inventario"];
  let anterior = location.hash;

  function rota() {
    const [nome, ...resto] = location.hash.slice(1).split("/");
    return { nome: nome || "painel", param: resto.join("/") };
  }
  function atualizar() {
    const { nome, param } = rota(), perfil = S.perfil();
    const tela = T[nome]?.perfis?.includes(perfil) ? nome : "painel";
    $("abas").innerHTML = ABAS.filter(a => T[a].perfis.includes(perfil)).map(a => {
      const ativa = a === tela || (tela === "registro" && a === "painel");
      return `<a href="#${a}"${ativa ? ' class="ativa" aria-current="page"' : ""}>${T[a].titulo}</a>`;
    }).join("");
    $("empresa").innerHTML = T.comum.opcoes(S.empresas().map(c => [c.empresa.id, c.empresa.nome]), S.config().empresa.id);
    $("perfil").value = perfil;
    T[tela].render($("tela"), param);
    if (location.hash !== anterior) { window.scrollTo(0, 0); anterior = location.hash; }
  }
  function aviso(msg, tipo = "ok") {
    const div = document.createElement("div");
    div.className = `aviso aviso-${tipo}`;
    div.textContent = msg;
    $("avisos").append(div);
    setTimeout(() => div.remove(), tipo === "erro" ? 9000 : 5000);
  }
  const ir = h => { if (location.hash === h) atualizar(); else location.hash = h; };

  E.app = { atualizar, aviso, ir };
  window.addEventListener("hashchange", atualizar);
  window.addEventListener("error", ev => aviso(`Erro: ${ev.message}`, "erro"));
  window.addEventListener("unhandledrejection", ev => aviso(`Erro: ${ev.reason?.message || ev.reason}`, "erro"));
  $("empresa").onchange = e => { S.trocarEmpresa(e.target.value); atualizar(); };
  $("perfil").onchange = e => { S.trocarPerfil(e.target.value); atualizar(); };
  S.reavaliar();
  atualizar();
})(Ecorganiza);
