// Enviar dado: só aparecem as unidades e os tipos que o perfil alcança, e os campos daquele tipo.
// Mesmo caminho do modelo do Ecorganiza (estado.receber): reenviar o mesmo mês gera nova versão, sem duplicar.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, R = E.nucleo.regras;
  const MOTIVOS = ["Manutenção preventiva", "Vazamento", "Instalação", "Troca de equipamento", "Outro"];
  const EXTRAS = ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"];
  let ultimo = null;   // resultado do último envio, mostrado ao lado do formulário

  function resultadoHTML(u) {
    const reg = S.registros().find(r => r.id === u.id);
    if (!reg) return "";
    const abertos = reg.alertas.filter(a => R.aberto(a, reg));
    const verbo = { criado: "Recebido", atualizado: "Nova versão registrada", complementado: "Complemento registrado", sem_alteracao: "Nada mudou" }[u.resultado];
    return `<section class="painel resultado-envio" aria-live="polite">
      <div class="painel-topo"><h2>${verbo}</h2>${C.selo(reg.status)}</div>
      <p>${C.itemHTML(reg)}</p>
      <p class="grande-num">${C.valor(reg.valor_original, reg.unidade_original)}${reg.conversao ? ` <span class="nota">= ${C.valor(reg.valor_normalizado, reg.unidade_normalizada)}</span>` : ""}</p>
      ${abertos.length ? `<p>A conferência automática encontrou:</p><ul class="alertas">${abertos.map(C.alertaHTML).join("")}</ul>` : "<p>Passou em todas as regras.</p>"}
      <p><a href="#registro/${reg.id}">Abrir o registro <span class="mono">${reg.id}</span></a></p>
    </section>`;
  }

  E.telas.enviar = {
    titulo: "Enviar dado",
    render(el, param) {
      const cfg = S.config(), cat = S.catalogo(), u = S.usuario();
      if (!cfg) { el.innerHTML = C.vazio("Ainda não há empresa", "Importe a primeira planilha para criar a empresa.", `<a class="btn btn-primario" href="#importar">Importar planilha</a>`); return; }
      const [ini, fim] = cfg.inventario.periodo, pre = param ? M.partes(decodeURIComponent(param)) : {}, vencido = M.ultimoMesVencido(cfg, S.hoje());
      const unidades = cfg.unidades.filter(un => un.fontes.some(f => C.alcanca({ unidade: un.id, fonte: f })));
      if (!unidades.length) { el.innerHTML = C.vazio("Nenhum dado no seu escopo", "Peça ao gestor para liberar o seu setor em Pessoas e acessos.", ""); return; }
      const u0 = unidades.some(x => x.id === pre.unidade) ? pre.unidade : unidades[0].id;
      el.innerHTML = `
        ${C.cabecalho("Enviar dado", "Um mês de um tipo de dado. Se o mês já tiver um valor, o novo vira uma versão nova e o anterior fica guardado.")}
        <div class="colunas colunas-form">
          <form class="painel form" data-acao="enviar">
            <label class="campo">Unidade<select name="unidade">${C.opcoes(unidades.map(x => [x.id, x.nome]), u0)}</select></label>
            <label class="campo">Tipo de dado<select name="fonte"></select></label>
            <label class="campo">Mês de referência<input type="month" name="periodo" required min="${ini}" max="${fim}" value="${pre.periodo || vencido || ini}"></label>
            <div class="campo-duplo">
              <label class="campo">Quantidade<input type="number" step="any" name="quantidade" inputmode="decimal" placeholder="ex.: 48120…" autocomplete="off"></label>
              <label class="campo">Unidade<select name="unidade_medida"></select></label>
            </div>
            <fieldset class="opcoes-radio"><legend>O valor é</legend>
              <label><input type="radio" name="tipo_valor" value="medido" checked> medido (conta, leitura ou nota)</label>
              <label><input type="radio" name="tipo_valor" value="estimado"> estimado</label>
              <label><input type="radio" name="tipo_valor" value="zero_confirmado"> zero: não houve consumo</label>
            </fieldset>
            <fieldset class="extras" hidden><legend>Recarga de gás refrigerante</legend>
              <label class="campo">Gás<select name="gas">${C.opcoes(E.dados.gases.map(g => [g.id, g.quioto ? g.id : `${g.id} (fora do inventário)`]), "R-410A")}</select></label>
              <label class="campo">Equipamento<input name="equipamento" list="lista-ativos" placeholder="ex.: ar-condicionado da expedição…" autocomplete="off"></label>
              <label class="campo">Motivo<select name="motivo">${C.opcoes(MOTIVOS.map(m => [m, m]), MOTIVOS[0])}</select></label>
              <label class="campo">Nº da ordem de serviço<input name="ordem_servico" autocomplete="off" spellcheck="false"></label>
              <label class="campo">kg recuperados<input type="number" step="any" min="0" name="kg_recuperados" value="0" inputmode="decimal"></label>
              <datalist id="lista-ativos"></datalist>
            </fieldset>
            <label class="campo">Comprovante<input type="file" name="arquivo"><span class="dica" data-evidencia></span></label>
            <label class="campo">Observação<textarea name="observacao" rows="2" autocomplete="off"></textarea></label>
            ${u.papel === "responsavel" ? "" : `<label class="campo">Enviado por<select name="enviado_por"></select></label>`}
            <p class="erro-campo" role="alert" hidden></p>
            <div class="form-acoes"><button class="btn btn-primario">Enviar dado</button></div>
          </form>
          <div>${ultimo ? resultadoHTML(ultimo) : `<section class="painel ajuda"><h2>Como o Ecorganiza confere</h2>
            <p>Ao enviar, o dado passa pelas regras na hora: unidade de medida, conversão, desvio em relação aos outros meses, comprovante e recarga sem ordem de serviço.</p>
            <p>Se tudo estiver certo, ele é aprovado na hora. Se algo destoar, ele fica com alerta e a ESG Now confere com você.</p></section>`}</div>
        </div>`;

      const form = el.querySelector("form"), campo = n => form.elements[n];
      function ajustar() {
        const un = M.unidade(cfg, campo("unidade").value), atual = campo("fonte").value;
        const fontes = un.fontes.filter(f => C.alcanca({ unidade: un.id, fonte: f }));
        campo("fonte").innerHTML = C.opcoes(fontes.map(id => [id, M.fonte(cat, id).nome]), !atual && fontes.includes(pre.fonte) ? pre.fonte : atual);
        const f = M.fonte(cat, campo("fonte").value);
        campo("unidade_medida").innerHTML = C.opcoes(Object.keys(f.conversoes).map(k => [k, k]), f.unidade_padrao);
        form.querySelector(".extras").hidden = !f.exige_os;
        el.querySelector("#lista-ativos").innerHTML = (cfg.ativos || []).filter(a => a.unidade === un.id).map(a => `<option value="${C.esc(`${a.id}: ${a.tipo} ${a.local || ""}`.trim())}">`).join("");
        el.querySelector("[data-evidencia]").textContent = `Esperado: ${f.evidencia}. No protótipo guardamos só o nome do arquivo.`;
        if (campo("enviado_por")) {
          const resp = M.responsavel(cfg, un.id, f.id, campo("periodo").value || vencido || ini);
          campo("enviado_por").innerHTML = C.opcoes(cfg.pessoas.filter(p => p.ativo !== false).map(p => [p.id, `${p.nome}${p.setor ? ` (${p.setor})` : ""}`]), resp?.id);
        }
      }
      ajustar();
      form.onchange = e => { if (["unidade", "fonte", "periodo"].includes(e.target.name)) ajustar(); };
      form.onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form)), f = M.fonte(cat, d.fonte), zero = d.tipo_valor === "zero_confirmado";
        const erro = form.querySelector(".erro-campo");
        if (d.quantidade === "" && !zero) { erro.textContent = "Informe a quantidade ou marque “zero: não houve consumo”."; erro.hidden = false; campo("quantidade").focus(); return; }
        const p = u.papel === "responsavel" ? M.pessoa(cfg, u.pessoa) : M.pessoa(cfg, d.enviado_por);
        try {
          const r = S.receber({
            unidade: d.unidade, fonte: d.fonte, periodo: d.periodo, valor_original: zero ? 0 : Number(d.quantidade), unidade_original: d.unidade_medida,
            tipo_valor: d.tipo_valor, observacao: d.observacao.trim(),
            extras: f.exige_os ? Object.fromEntries(EXTRAS.map(c => [c, d[c]]).filter(([, v]) => String(v).trim() !== "")) : {},
            evidencias: d.arquivo?.name ? [{ nome: d.arquivo.name, nivel: "A", em: S.hoje(), por: p?.nome || u.nome }] : [],
            origem: { enviado_por: p?.id || null, remetente: p?.nome || u.nome, canal: "Formulário Ecorganiza", recebido_em: S.hoje(), arquivo: null, linha: null },
            motivo: "Reenvio pelo formulário"
          });
          if (r.resultado === "ambiguo") throw new Error("Este mês tem dois registros em dúvida: a ESG Now precisa escolher o válido antes.");
          S.reavaliar();
          ultimo = { resultado: r.resultado, id: r.reg.id };
          E.app.aviso(r.resultado === "sem_alteracao" ? "Nada mudou: o valor já estava assim." : "Dado enviado e conferido.");
          E.app.ir("#enviar");
        } catch (err) { erro.textContent = err.message; erro.hidden = false; }
      };
    }
  };
})(Ecorganiza);
