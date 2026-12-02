// Entrada: login de demonstração (qualquer senha entra), mas cada conta abre só o que o perfil dela permite.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, A = E.nucleo.acesso;

  // O mapa vivo: 3 unidades × 12 meses que se conferem uma vez ao abrir a página (o único momento animado do app).
  function miniMapa() {
    const linhas = [
      ["Taquara", "aprovado aprovado aprovado aprovado com_alerta aprovado aprovado aprovado faltando aprovado esperado esperado"],
      ["Parobé", "aprovado aprovado duplicado aprovado aprovado aprovado aprovado aprovado com_alerta com_alerta esperado esperado"],
      ["Igrejinha", "aprovado com_alerta aprovado aprovado aprovado com_alerta aprovado com_alerta aprovado aprovado esperado esperado"]
    ];
    let i = 0;
    return `<div class="mini-mapa" aria-hidden="true">
      <div class="mini-meses">${E.nucleo.normalizacao.MESES.map(m => `<span>${m}</span>`).join("")}</div>
      ${linhas.map(([nome, st]) => `<div class="mini-linha"><span class="mini-nome">${nome}</span>${st.split(" ")
        .map(s => `<span class="mini-tile" style="--i:${i++}"><span class="tile t-esperado"></span><span class="tile t-${s} revela">${C.ICONE[s]}</span></span>`).join("")}</div>`).join("")}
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
            <h1>Os dados ambientais da empresa, conferidos no mês em que chegam.</h1>
            <p class="entrada-sub">Importe a planilha do cliente, veja o que falta em cada unidade e libere o inventário de emissões só com dado aprovado.</p>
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
        try { S.entrar(login); E.app.ir("#inicio"); }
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
