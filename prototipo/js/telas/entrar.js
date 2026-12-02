// Entrada: login de demonstração (qualquer senha entra), mas cada conta abre só o que o perfil dela permite.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, A = E.nucleo.acesso;

  // A grade da revisão em miniatura: a planilha chega cinza e se organiza ao abrir a página.
  function miniMapa() {
    const linhas = [
      ["Taquara", "ok ok ok ok conferir ok ok ok falta ok futuro futuro"],
      ["Parobé", "ok ok duplicado ok ok ok ok ok conferir conferir futuro futuro"],
      ["Igrejinha", "ok conferir ok ok ok conferir ok conferir ok ok futuro futuro"]
    ];
    let i = 0;
    return `<div class="mini-mapa" aria-hidden="true">
      <div class="mini-meses">${E.nucleo.normalizacao.MESES.map(m => `<span>${m}</span>`).join("")}</div>
      ${linhas.map(([nome, st]) => `<div class="mini-linha"><span class="mini-nome">${nome}</span>${st.split(" ")
        .map(s => `<span class="mini-cel c-${s}" style="--i:${i++}"></span>`).join("")}</div>`).join("")}
    </div>`;
  }

  function contasHTML() {
    const porEmpresa = {};
    for (const c of S.contas().filter(c => c.papel !== "analista")) (porEmpresa[c.empresa] ||= []).push(c);
    const conta = c => `<li><button class="conta" data-login="${C.esc(c.login)}"${c.ativo ? "" : " disabled"}>
        <span class="conta-nome">${C.esc(c.nome)}</span>
        <span class="conta-papel">${!c.ativo ? "Conta desativada: saiu da empresa" : c.papel === "analista" ? C.esc(A.DESCRICAO.analista) : `${A.PAPEIS[c.papel]}${c.setor ? `, ${C.esc(c.setor)}` : ""}`}</span>
        <span class="conta-login">${C.esc(c.login)}</span></button></li>`;
    const analista = S.contas()[0];
    return `<section class="contas" aria-labelledby="t-contas">
      <h2 id="t-contas">Contas de demonstração</h2>
      <ul>${conta(analista)}</ul>
      ${Object.entries(porEmpresa).map(([empresa, lista]) => `<h3>${C.esc(empresa)}</h3><ul>${lista.map(conta).join("")}</ul>`).join("")
        || `<p class="nota">As contas das pessoas da empresa aparecem aqui depois que o analista importa a primeira planilha.</p>`}
    </section>`;
  }

  E.telas.entrar = {
    publica: true,
    render(el) {
      el.innerHTML = `
        <div class="entrada">
          <section class="entrada-marca">
            <p class="marca-nome">${C.marca(30)}<span translate="no">Ecorganiza</span></p>
            <h1>A planilha da empresa, organizada e pronta para a ESG Now.</h1>
            <p class="entrada-sub">Importe a planilha, veja tudo organizado por unidade e mês, resolva o que falta e exporte pronto para a plataforma da ESG Now.</p>
            ${miniMapa()}
            <p class="entrada-rodape">Time Confiança, Hackathon Ecovalor e ESG Now 2026. Dados fictícios.</p>
          </section>
          <section class="entrada-form">
            <form data-acao="entrar" class="cartao-entrar">
              <h2>Entrar</h2>
              <label class="campo">Usuário<input name="usuario" autocomplete="username" spellcheck="false" autocapitalize="none" required placeholder="ex.: analista…"></label>
              <label class="campo">Senha<input name="senha" type="password" autocomplete="current-password" required></label>
              <p class="erro-campo" role="alert" hidden></p>
              <button class="btn btn-primario btn-largo">Entrar</button>
              <p class="nota">Protótipo: o login não é real e qualquer senha entra. O que cada perfil pode ver e editar, sim, é aplicado.</p>
            </form>
            ${contasHTML()}
            <p class="recomecar"><button class="btn-quieto" data-clique="recomecar">Apagar os dados de demonstração deste navegador</button></p>
          </section>
        </div>`;
      const entrar = login => {
        try { S.entrar(login); E.app.ir(""); }
        catch (erro) { const p = el.querySelector(".erro-campo"); p.textContent = erro.message; p.hidden = false; el.querySelector("[name=usuario]").focus(); }
      };
      el.onsubmit = e => { e.preventDefault(); entrar(new FormData(e.target).get("usuario")); };
      el.onclick = e => {
        const conta = e.target.closest("[data-login]");
        if (conta) return entrar(conta.dataset.login);
        if (e.target.closest("[data-clique=recomecar]") && confirm("Apagar empresas, registros e cálculos guardados neste navegador?")) { S.apagarTudo(); E.app.atualizar(); }
      };
    }
  };
})(Ecorganiza);
