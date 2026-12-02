// Fatores de emissão: os números que transformam cada dado em tCO2e. Sem fator com fonte, o portão não abre (G6).
// O analista preenche com a ferramenta da FGV; a edição fica guardada e vale só para o cálculo.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao;
  const SITUACAO = { oficial: ["aprovado", "Oficial"], demonstrativo: ["com_alerta", "Demonstrativo"], pendente: ["faltando", "Pendente"], fora_do_inventario: ["arquivado", "Fora do total"] };
  let todos = false;

  E.telas.fatores = {
    titulo: "Fatores de emissão",
    render(el) {
      const cfg = S.config(), cat = S.catalogo();
      const emUso = new Set(cfg ? cfg.unidades.flatMap(u => u.fontes) : []);
      const lista = S.fatores().filter(f => todos || !cfg || emUso.has(f.fonte));
      const linha = f => {
        const [st, rot] = SITUACAO[f.status] || ["esperado", f.status];
        return `<tr><th scope="row">${C.esc(M.fonte(cat, f.fonte)?.nome || f.fonte)}${f.gas ? ` <span class="mono">${C.esc(f.gas)}</span>` : ""}</th>
          <td class="num">${f.valor == null ? "—" : N.fmt(f.valor, 4)}</td><td>${C.esc(f.unidade)}</td><td><span class="selo s-${st}">${rot}</span>${f.editado ? ` <span class="nota">editado</span>` : ""}</td>
          <td class="origem">${C.esc(f.origem)}</td>
          <td><details class="editar-fator"><summary>Editar</summary><form data-fator="${C.esc(f.id)}" class="form-fator">
            <label class="campo">Valor<input name="valor" type="number" step="any" value="${f.valor ?? ""}" inputmode="decimal" required></label>
            <label class="campo">Unidade<input name="unidade" value="${C.esc(f.unidade)}" autocomplete="off" spellcheck="false" required></label>
            <label class="campo">Situação<select name="status">${C.opcoes([["oficial", "Oficial"], ["demonstrativo", "Demonstrativo"]], f.status === "oficial" ? "oficial" : "demonstrativo")}</select></label>
            <label class="campo">Versão<input name="versao" value="${C.esc(f.versao === "—" ? "" : f.versao)}" placeholder="ex.: FGV fev/2027…" autocomplete="off"></label>
            <label class="campo campo-largo">Origem<input name="origem" value="${C.esc(f.status === "pendente" ? "" : f.origem)}" required placeholder="Documento e página de onde saiu o número…" autocomplete="off"></label>
            <div class="form-acoes"><button class="btn btn-primario">Salvar fator</button>${f.editado ? `<button type="button" class="btn" data-restaurar="${C.esc(f.id)}">Voltar ao padrão</button>` : ""}</div>
          </form></details></td></tr>`;
      };
      el.innerHTML = `
        ${C.cabecalho("Fatores de emissão", "O número que transforma cada dado em tCO₂e. Sem fator com fonte, o portão não abre. Os oficiais de 2026 saem com a ferramenta da FGV em fev/2027.",
          cfg ? `<label class="interruptor"><input type="checkbox" data-todos${todos ? " checked" : ""}> Mostrar todos os tipos</label>` : "")}
        <p class="nota explica">Convenção do cálculo: tCO₂e = dado na unidade padrão × fator ÷ 1000. Gases usam o GWP do AR5, adotado pelo Programa Brasileiro GHG Protocol.</p>
        <div class="rolagem painel painel-tabela"><table class="tabela">
          <thead><tr><th scope="col">Tipo de dado</th><th scope="col" class="num">Valor</th><th scope="col">Unidade</th><th scope="col">Situação</th><th scope="col">Origem</th><th scope="col"><span class="sr">Editar</span></th></tr></thead>
          <tbody>${lista.map(linha).join("")}</tbody></table></div>`;
      el.onchange = e => { if (e.target.matches("[data-todos]")) { todos = e.target.checked; E.app.atualizar(); } };
      el.onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.target));
        try {
          S.editarFator(e.target.dataset.fator, { valor: Number(d.valor), unidade: d.unidade.trim(), status: d.status, versao: d.versao.trim() || "editado", origem: d.origem.trim() });
          E.app.aviso("Fator salvo. Os cálculos feitos antes ficam desatualizados até calcular de novo.");
        } catch (erro) { E.app.aviso(erro.message, "erro"); }
        E.app.atualizar();
      };
      el.onclick = e => {
        const b = e.target.closest("[data-restaurar]");
        if (b) { S.restaurarFator(b.dataset.restaurar); E.app.aviso("Fator de volta ao padrão."); E.app.atualizar(); }
      };
    }
  };
})(Ecorganiza);
