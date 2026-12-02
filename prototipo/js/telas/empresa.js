// Empresa: a estrutura que a importação criou, editável. Unidades, tipos de dado de cada unidade e calendário.
// Mudou a estrutura, a matriz esperada muda junto: é ela que diz o que falta.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, X = E.servicos.exportacao;

  E.telas.empresa = {
    titulo: "Empresa",
    render(el) {
      const cfg = S.config();
      if (!cfg) { el.innerHTML = C.vazio("Sem empresa ainda", "A primeira importação cria a empresa.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const cat = S.catalogo(), inv = cfg.inventario;
      const emUso = [...new Set(cfg.unidades.flatMap(u => u.fontes))];
      const nomeU = u => u === "*" ? "Todas" : [].concat(u).map(id => M.unidade(cfg, id)?.nome || id).join(", ");
      el.innerHTML = `
        ${C.cabecalho(C.esc(cfg.empresa.nome), "Unidades, tipos de dado de cada unidade e calendário. A matriz de dados esperados sai daqui.",
          `<button class="btn" data-clique="exportar">Baixar configuração (.json)</button>`)}
        <section class="painel"><h2>Inventário</h2>
          <form class="campos-linha" data-acao="inventario">
            <label class="campo campo-largo">Nome da empresa<input name="nome" value="${C.esc(cfg.empresa.nome)}" autocomplete="organization" required></label>
            <label class="campo">Ano-base<input value="${inv.ano_base}" readonly></label>
            <label class="campo">Prazo de envio<select name="prazo">${C.opcoes(Array.from({ length: 28 }, (_, i) => [i + 1, `dia ${i + 1} do mês seguinte`]), inv.prazo_envio_dia)}</select></label>
            <label class="campo">Limite organizacional<input value="${C.esc(inv.abordagem)}" readonly></label>
            <div class="form-acoes"><button class="btn btn-primario">Salvar</button></div>
          </form></section>
        <section class="painel"><div class="painel-topo"><h2>Tipos de dado por unidade</h2>
          <p class="nota">Marcado: o Ecorganiza espera esse dado todo mês naquela unidade. Desmarcar não apaga o que já chegou.</p></div>
          <div class="rolagem"><table class="tabela tabela-matriz">
            <thead><tr><th scope="col">Unidade</th>${emUso.map(f => `<th scope="col">${C.esc(M.fonte(cat, f).curto)}</th>`).join("")}</tr></thead>
            <tbody>${cfg.unidades.map(u => `<tr><th scope="row">${C.esc(u.nome)}<span class="nota">${C.esc(u.tipo || "")}</span></th>${emUso.map(f => `<td>
              <input type="checkbox" data-aplica="${u.id}|${f}"${u.fontes.includes(f) ? " checked" : ""} aria-label="${C.esc(u.nome)} recebe ${C.esc(M.fonte(cat, f).nome)}"></td>`).join("")}</tr>`).join("")}</tbody>
          </table></div>
          <div class="colunas">
            <form class="campos-linha" data-acao="ligar"><h3>Ligar um tipo de dado</h3>
              <label class="campo">Unidade<select name="unidade">${C.opcoes(cfg.unidades.map(u => [u.id, u.nome]))}</select></label>
              <label class="campo campo-largo">Tipo de dado<select name="fonte">${C.opcoes(cat.filter(f => !emUso.includes(f.id)).map(f => [f.id, `${f.nome} (${f.unidade_padrao})`]))}</select></label>
              <div class="form-acoes"><button class="btn">Ligar</button></div></form>
            <form class="campos-linha" data-acao="unidade"><h3>Adicionar unidade</h3>
              <label class="campo campo-largo">Nome<input name="nome" required placeholder="ex.: Filial Novo Hamburgo…" autocomplete="off"></label>
              <label class="campo">Tipo<input name="tipo" placeholder="ex.: Fábrica…" autocomplete="off"></label>
              <div class="form-acoes"><button class="btn">Adicionar</button></div></form>
          </div></section>
        <section class="painel"><div class="painel-topo"><h2>Eventos de calendário</h2>
          <p class="nota">Férias coletivas, paradas e reformas. O mês do evento sai da comparação de desvios e não gera alerta.</p></div>
          ${cfg.eventos.length ? `<ul class="lista">${cfg.eventos.map((ev, i) => `<li class="linha-evento"><span><strong>${C.esc(ev.descricao)}</strong>
            ${C.dataBR(ev.de)} a ${C.dataBR(ev.ate)}, ${C.esc(nomeU(ev.unidades).toLowerCase() === "todas" ? "todas as unidades" : nomeU(ev.unidades))}</span>
            <button class="btn-quieto" data-remover-evento="${i}">Remover</button></li>`).join("")}</ul>` : `<p class="nota">Nenhum evento.</p>`}
          <form class="campos-linha" data-acao="evento">
            <label class="campo campo-largo">Evento<input name="descricao" required placeholder="ex.: Parada para manutenção…" autocomplete="off"></label>
            <label class="campo">De<input name="de" type="date" required></label><label class="campo">Até<input name="ate" type="date" required></label>
            <label class="campo">Unidade<select name="unidades">${C.opcoes([["*", "Todas"], ...cfg.unidades.map(u => [u.id, u.nome])])}</select></label>
            <div class="form-acoes"><button class="btn">Adicionar evento</button></div></form></section>
        ${(cfg.tipos_extras || []).length ? `<section class="painel"><h2>Tipos criados nesta empresa</h2><ul class="lista">${cfg.tipos_extras.map(t => `<li class="linha-evento">
          <span><strong>${C.esc(t.nome)}</strong> em ${C.esc(t.unidade_padrao)}, ${t.escopo ? `Escopo ${t.escopo}` : "fora do inventário de GEE"}</span></li>`).join("")}</ul></section>` : ""}
        ${C.pode("criarEmpresa") ? `<section class="painel perigo"><h2>Excluir a empresa</h2><p class="nota">Apaga a empresa, os registros e os cálculos guardados neste navegador.</p>
          <button class="btn btn-perigo" data-clique="excluir">Excluir ${C.esc(cfg.empresa.nome)}</button></section>` : ""}`;

      const mudar = (fn, aviso) => { try { S.alterarEmpresa(fn); if (aviso) E.app.aviso(aviso); } catch (erro) { E.app.aviso(erro.message, "erro"); } E.app.atualizar(); };
      el.onchange = e => {
        const [u, f] = (e.target.dataset.aplica || "").split("|");
        if (!u) return;
        mudar(c => { const un = M.unidade(c, u); un.fontes = e.target.checked ? [...un.fontes, f] : un.fontes.filter(x => x !== f); },
          e.target.checked ? "Tipo ligado: passa a ser esperado todo mês." : "Tipo desligado: não é mais cobrado nesta unidade.");
      };
      el.onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.target));
        const acoes = {
          inventario: () => mudar(c => { c.empresa.nome = d.nome.trim(); c.inventario.prazo_envio_dia = Number(d.prazo); }, "Empresa salva."),
          ligar: () => d.fonte && mudar(c => { const un = M.unidade(c, d.unidade); if (!un.fontes.includes(d.fonte)) un.fontes.push(d.fonte); }, "Tipo ligado."),
          unidade: () => mudar(c => {
            const usados = new Set(c.unidades.map(x => x.id));
            let id = N.chaveTexto(d.nome).replace(/[^a-z]/g, "").slice(0, 3).toUpperCase() || "UN", n = 2;
            const base = id;
            while (usados.has(id)) id = base + n++;
            c.unidades.push({ id, nome: d.nome.trim(), tipo: d.tipo.trim() || "Unidade", aliases: [], fontes: [] });
          }, "Unidade adicionada. Ligue os tipos de dado dela na tabela."),
          evento: () => mudar(c => c.eventos.push({ descricao: d.descricao.trim(), de: d.de, ate: d.ate, unidades: d.unidades === "*" ? "*" : [d.unidades] }), "Evento adicionado.")
        };
        acoes[e.target.dataset.acao]?.();
      };
      el.onclick = e => {
        const ev = e.target.closest("[data-remover-evento]");
        if (ev) return mudar(c => c.eventos.splice(Number(ev.dataset.removerEvento), 1), "Evento removido.");
        if (e.target.closest("[data-clique=exportar]")) X.baixarJSON(cfg, `config_${cfg.empresa.id}.json`);
        if (e.target.closest("[data-clique=excluir]") && confirm(`Excluir ${cfg.empresa.nome}, com todos os registros e cálculos? Não dá para desfazer.`)) {
          S.excluirEmpresa(); E.app.aviso("Empresa excluída."); E.app.ir("#inicio");
        }
      };
    }
  };
})(Ecorganiza);
