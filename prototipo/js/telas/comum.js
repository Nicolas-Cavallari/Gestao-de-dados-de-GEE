// Utilitários das telas. Tudo que vem de planilha passa por esc(): o conteúdo é de terceiros.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, R = E.nucleo.regras;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUS = { esperado: "Esperado", faltando: "Faltando", com_alerta: "Com alerta", aguardando_cliente: "Aguardando cliente",
    aprovado: "Aprovado", rejeitado: "Rejeitado", arquivado: "Arquivado", duplicado: "Duplicado", recebido: "Recebido" };
  const ICONE = { esperado: "", faltando: "✕", com_alerta: "!", aguardando_cliente: "?", aprovado: "✓", rejeitado: "✕", arquivado: "–", duplicado: "2" };
  const SEV = { bloqueia: "Bloqueia", alerta: "Alerta", info: "Info" };

  const badge = st => `<span class="badge st-${st}">${STATUS[st] || esc(st)}</span>`;
  const dataBR = d => d ? String(d).slice(0, 10).split("-").reverse().join("/") : "—";
  const dataHora = iso => iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";
  const valor = (v, u) => `${esc(typeof v === "number" ? N.fmt(v) : v)} ${esc(u ?? "")}`.trim();
  const opcoes = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? " selected" : ""}>${esc(t)}</option>`).join("");
  const nomeItem = (cfg, it) => `${M.unidade(cfg, it.unidade)?.nome} · ${M.fonte(E.dados.catalogo, it.fonte)?.curto} · ${N.nomeMes(it.periodo)}`;
  const alertaHTML = a => `<li class="alerta sev-${a.sev}"><span class="sev">${SEV[a.sev]}</span> <strong>${a.regra} ${esc(R.NOME[a.regra])}</strong>: ${esc(a.msg)}</li>`;

  // Rascunho de e-mail para um responsável (base do slide 6): um item por linha, com o pedido de cada pendência.
  function email(pessoa, itens) {
    return [`Olá, ${pessoa ? pessoa.nome : "equipe"}!`, "",
      `Conferimos os dados recebidos e precisamos da sua ajuda com ${itens.length} ${itens.length === 1 ? "item" : "itens"}:`, "",
      ...itens.map(i => `• ${i.nome}: ${i.pedidos.join(" ")}`), "",
      "Você pode responder pelo formulário do Ecorganiza ou na planilha de pendências anexa. Conferindo mês a mês, resolvemos tudo enquanto as contas e notas ainda estão à mão.", "",
      "Obrigado!", "Equipe ESG Now"].join("\n");
  }

  E.telas.comum = { esc, STATUS, ICONE, SEV, badge, dataBR, dataHora, valor, opcoes, nomeItem, alertaHTML, email };
})(Ecorganiza);
