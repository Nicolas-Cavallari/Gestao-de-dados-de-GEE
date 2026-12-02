// Pessoas e acessos: quem entra no Ecorganiza e o que cada pessoa vê e edita.
// O acesso de um responsável é o que ele informa: unidade (ou todas) × tipo de dado (ou todos), com vigência.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, A = E.nucleo.acesso;

  E.telas.pessoas = {
    titulo: "Pessoas e acessos",
    render(el) {
      const cfg = S.config();
      if (!cfg) { el.innerHTML = C.vazio("Sem pessoas ainda", "A importação cria uma conta para cada pessoa que enviou dados.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const cat = S.catalogo(), emUso = [...new Set(cfg.unidades.flatMap(u => u.fontes))];
      const nomeU = u => u === "*" ? "Todas as unidades" : [].concat(u).map(id => M.unidade(cfg, id)?.nome || id).join(", ");
      const nomeF = f => f === "*" ? "todos os tipos" : [].concat(f).map(id => M.fonte(cat, id)?.curto || id).join(", ");
      const pessoa = p => {
        const acessos = cfg.responsabilidades.map((r, i) => ({ r, i })).filter(({ r }) => r.pessoa === p.id && r.papel === "envia");
        return `<li class="pessoa">
          <div class="pessoa-topo">
            <span class="avatar" aria-hidden="true">${C.esc(p.nome[0] || "?")}</span>
            <div><strong>${C.esc(p.nome)}</strong> <span class="mono nota">${C.esc(p.login || "")}</span>
              <p class="nota">${A.PAPEIS[p.papel]}${p.setor ? `, ${C.esc(p.setor)}` : ""}${p.ativo === false ? `. Desativada${p.motivo ? `: ${C.esc(p.motivo)}` : ""}` : ""}</p></div>
          </div>
          <form class="campos-linha" data-pessoa="${p.id}">
            <label class="campo">Setor<input name="setor" value="${C.esc(p.setor || "")}" autocomplete="off"></label>
            <label class="campo">Perfil<select name="papel">${C.opcoes([["responsavel", A.PAPEIS.responsavel], ["gestor", A.PAPEIS.gestor]], p.papel)}</select></label>
            <label class="interruptor"><input type="checkbox" name="ativo"${p.ativo !== false ? " checked" : ""}> Conta ativa</label>
            <div class="form-acoes"><button class="btn">Salvar</button></div>
          </form>
          ${p.papel === "gestor" ? `<p class="nota">Gestor: vê e edita todos os dados da empresa.</p>` : `<div class="acessos"><h3>Pode ver e editar</h3>
            ${acessos.length ? `<ul class="lista">${acessos.map(({ r, i }) => `<li class="linha-evento"><span><strong>${C.esc(nomeU(r.unidade))}</strong>: ${C.esc(nomeF(r.fonte))}
              <span class="nota">desde ${N.nomeMes(r.de)}${r.ate ? `, até ${N.nomeMes(r.ate)}` : ""}</span></span><button class="btn-quieto" data-remover="${i}">Remover</button></li>`).join("")}</ul>`
              : `<p class="nota">Nenhum acesso ainda: esta pessoa entra, mas não vê nenhum dado.</p>`}
            <details class="dar-acesso"${acessos.length ? "" : " open"}><summary>Dar ${acessos.length ? "outro " : ""}acesso</summary>
            <form class="campos-linha" data-acesso="${p.id}">
              <label class="campo">Unidade<select name="unidade">${C.opcoes([["*", "Todas"], ...cfg.unidades.map(u => [u.id, u.nome])])}</select></label>
              <label class="campo">Tipo de dado<select name="fonte">${C.opcoes([["*", "Todos"], ...emUso.map(f => [f, M.fonte(cat, f).curto])])}</select></label>
              <label class="campo">Desde<input type="month" name="de" value="${cfg.inventario.periodo[0]}" required></label>
              <div class="form-acoes"><button class="btn">Dar acesso</button></div>
            </form></details></div>`}
        </li>`;
      };
      el.innerHTML = `
        ${C.cabecalho("Pessoas e acessos", "Quem entra no Ecorganiza e o que cada pessoa vê e edita. O login do protótipo não é real; os acessos, sim.")}
        <section class="painel"><ul class="pessoas">${cfg.pessoas.map(pessoa).join("")}</ul></section>
        <section class="painel"><h2>Adicionar pessoa</h2>
          <form class="campos-linha" data-acao="nova">
            <label class="campo campo-largo">Nome<input name="nome" required autocomplete="off" placeholder="ex.: Roberto…"></label>
            <label class="campo">Setor<input name="setor" autocomplete="off" placeholder="ex.: Manutenção…"></label>
            <label class="campo">Perfil<select name="papel">${C.opcoes([["responsavel", A.PAPEIS.responsavel], ["gestor", A.PAPEIS.gestor]], "responsavel")}</select></label>
            <div class="form-acoes"><button class="btn btn-primario">Adicionar</button></div>
          </form><p class="nota">${C.esc(A.DESCRICAO.responsavel)} ${C.esc(A.DESCRICAO.gestor)}</p></section>`;

      const mudar = (fn, aviso) => { try { S.alterarEmpresa(fn, "pessoas"); E.app.aviso(aviso); } catch (erro) { E.app.aviso(erro.message, "erro"); } E.app.atualizar(); };
      el.onsubmit = e => {
        e.preventDefault();
        const f = e.target, d = Object.fromEntries(new FormData(f));
        if (f.dataset.pessoa) return mudar(c => Object.assign(M.pessoa(c, f.dataset.pessoa), { setor: d.setor.trim(), papel: d.papel, ativo: Boolean(d.ativo) }), "Pessoa salva.");
        if (f.dataset.acesso) return mudar(c => c.responsabilidades.push({ pessoa: f.dataset.acesso, unidade: d.unidade, fonte: d.fonte === "*" ? "*" : [d.fonte], papel: "envia", de: d.de }), "Acesso dado.");
        if (f.dataset.acao === "nova") mudar(c => {
          let id = N.slug(d.nome), n = 2;
          while (c.pessoas.some(p => p.id === id)) id = `${N.slug(d.nome)}-${n++}`;
          c.pessoas.push({ id, nome: d.nome.trim(), setor: d.setor.trim(), papel: d.papel, ativo: true, aliases: [] });
        }, "Pessoa adicionada. A conta dela já aparece na tela de entrada.");
      };
      el.onclick = e => {
        const b = e.target.closest("[data-remover]");
        if (b && confirm("Remover este acesso? A pessoa deixa de ver e editar esses dados.")) mudar(c => c.responsabilidades.splice(Number(b.dataset.remover), 1), "Acesso removido.");
      };
    }
  };
})(Ecorganiza);
