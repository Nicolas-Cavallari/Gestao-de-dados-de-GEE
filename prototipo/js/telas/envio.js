// Formulário de envio: só mostra as fontes da unidade escolhida e os campos daquela fonte.
// Mesmo caminho do modelo do Ecorganiza (estado.receber): reenviar o mesmo mês gera nova versão, sem duplicar.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, R = E.nucleo.regras;
  const GASES = ["R-410A", "R-32", "R-134a", "R-407C", "R-404A", "Outro"];
  const MOTIVOS = ["Manutenção preventiva", "Vazamento", "Instalação", "Troca de equipamento", "Outro"];
  const EXTRAS = ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"];
  let ultimo = null;   // resultado do último envio, mostrado abaixo do formulário

  function resultadoHTML(u) {
    const reg = S.registros().find(r => r.id === u.id);
    if (!reg) return "";
    const abertos = reg.alertas.filter(a => R.aberto(a, reg));
    const verbo = { criado: "Recebido", atualizado: "Nova versão registrada", complementado: "Complemento registrado", sem_alteracao: "Nada mudou" }[u.resultado];
    return `<section class="card">
      <h3>${verbo}: <a href="#registro/${reg.id}">${reg.id}</a> ${C.badge(reg.status)}</h3>
      <p>${C.esc(C.nomeItem(S.config(), reg))} · ${C.valor(reg.valor_original, reg.unidade_original)}${reg.conversao ? ` → ${C.valor(reg.valor_normalizado, reg.unidade_normalizada)}` : ""}</p>
      ${abertos.length ? `<p>A validação automática encontrou:</p><ul class="alertas">${abertos.map(C.alertaHTML).join("")}</ul>` : "<p>Passou em todas as regras.</p>"}
    </section>`;
  }

  E.telas.envio = {
    titulo: "Enviar dado", perfis: ["analista", "cliente"],
    render(el, param) {
      const cfg = S.config(), cat = E.dados.catalogo, [ini, fim] = cfg.inventario.periodo;
      const pre = param ? M.partes(decodeURIComponent(param)) : {}, vencido = M.ultimoMesVencido(cfg, S.hoje());
      const u0 = M.unidade(cfg, pre.unidade) ? pre.unidade : cfg.unidades[0].id;
      el.innerHTML = `
        <section class="card">
          <h2>Enviar dado do mês</h2>
          <p class="sub">Só aparecem as fontes que se aplicam à unidade. Reenviar o mesmo mês gera nova versão, sem duplicar.</p>
          <form class="form" data-acao="enviar">
            <label>Unidade <select name="unidade">${C.opcoes(cfg.unidades.map(u => [u.id, u.nome]), u0)}</select></label>
            <label>Fonte <select name="fonte"></select></label>
            <label>Mês de referência <input type="month" name="periodo" required min="${ini}" max="${fim}" value="${pre.periodo || vencido || ini}"></label>
            <label>Quantidade <input type="number" step="any" name="quantidade" placeholder="ex.: 48120"></label>
            <label>Unidade de medida <select name="unidade_medida"></select></label>
            <label>Enviado por <select name="enviado_por"></select></label>
            <fieldset><legend>O valor é</legend>
              <label><input type="radio" name="tipo_valor" value="medido" checked> Medido (conta, leitura, nota)</label>
              <label><input type="radio" name="tipo_valor" value="estimado"> Estimado</label>
              <label><input type="radio" name="tipo_valor" value="zero_confirmado"> Zero: não houve consumo</label>
            </fieldset>
            <fieldset class="extras" hidden><legend>Recarga de gás refrigerante</legend>
              <label>Gás <select name="gas">${C.opcoes(GASES.map(g => [g, g]), "R-410A")}</select></label>
              <label>Equipamento <input name="equipamento" list="lista-ativos" placeholder="ex.: ar-condicionado da expedição"></label>
              <label>Motivo <select name="motivo">${C.opcoes(MOTIVOS.map(m => [m, m]), MOTIVOS[0])}</select></label>
              <label>Nº da ordem de serviço <input name="ordem_servico"></label>
              <label>kg recuperados <input type="number" step="any" min="0" name="kg_recuperados" value="0"></label>
              <datalist id="lista-ativos"></datalist>
            </fieldset>
            <label>Comprovante <input type="file" name="arquivo"><small class="nota" data-evidencia></small></label>
            <label>Observação <textarea name="observacao" rows="2"></textarea></label>
            <button class="primario">Enviar</button>
          </form>
        </section>
        ${ultimo ? resultadoHTML(ultimo) : ""}`;

      const form = el.querySelector("form"), campo = n => form.elements[n];
      function ajustar() {
        const u = M.unidade(cfg, campo("unidade").value), atual = campo("fonte").value;
        campo("fonte").innerHTML = C.opcoes(u.fontes.map(id => [id, M.fonte(cat, id).nome]), !atual && u.fontes.includes(pre.fonte) ? pre.fonte : atual);
        const f = M.fonte(cat, campo("fonte").value);
        campo("unidade_medida").innerHTML = C.opcoes(Object.keys(f.conversoes).map(k => [k, k]), f.unidade_padrao);
        form.querySelector(".extras").hidden = !f.exige_os;
        el.querySelector("#lista-ativos").innerHTML = (cfg.ativos || []).filter(a => a.unidade === u.id)
          .map(a => `<option value="${C.esc(`${a.id}: ${a.tipo} ${a.local || ""}`.trim())}">`).join("");
        el.querySelector("[data-evidencia]").textContent = `Esperado: ${f.evidencia}. No protótipo guardamos só o nome do arquivo.`;
        const resp = M.responsavel(cfg, u.id, f.id, campo("periodo").value || vencido || ini);
        campo("enviado_por").innerHTML = C.opcoes(cfg.pessoas.filter(p => p.ativo !== false).map(p => [p.id, `${p.nome} (${p.area})`]), resp?.id);
      }
      ajustar();
      form.onchange = e => { if (["unidade", "fonte", "periodo"].includes(e.target.name)) ajustar(); };
      form.onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form)), f = M.fonte(cat, d.fonte), p = M.pessoa(cfg, d.enviado_por);
        const zero = d.tipo_valor === "zero_confirmado";
        if (d.quantidade === "" && !zero) return E.app.aviso("Informe a quantidade (ou marque “Zero: não houve consumo”).", "erro");
        const r = S.receber({
          unidade: d.unidade, fonte: d.fonte, periodo: d.periodo, valor_original: zero ? 0 : Number(d.quantidade), unidade_original: d.unidade_medida,
          tipo_valor: d.tipo_valor, observacao: d.observacao.trim(),
          extras: f.exige_os ? Object.fromEntries(EXTRAS.map(c => [c, d[c]]).filter(([, v]) => String(v).trim() !== "")) : {},
          evidencias: d.arquivo?.name ? [{ nome: d.arquivo.name, nivel: "A", em: S.hoje(), por: p?.nome }] : [],
          origem: { enviado_por: p?.id || null, remetente: p?.nome || "?", canal: "Formulário Ecorganiza", recebido_em: S.hoje(), arquivo: null, linha: null },
          motivo: "Reenvio pelo formulário"
        });
        if (r.resultado === "ambiguo") return E.app.aviso("Este item tem duplicidade aberta: o analista precisa escolher o registro válido antes.", "erro");
        S.reavaliar();
        ultimo = { resultado: r.resultado, id: r.reg.id };
        E.app.ir("#envio");
      };
    }
  };
})(Ecorganiza);
