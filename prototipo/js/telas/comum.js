// Peças comuns das telas. Tudo que vem de planilha passa por esc(): o conteúdo é de terceiros.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, R = E.nucleo.regras, A = E.nucleo.acesso, S = () => E.servicos.estado;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUS = { esperado: "A vencer", faltando: "Faltando", com_alerta: "Com alerta", aguardando_cliente: "Aguardando cliente",
    aprovado: "Aprovado", rejeitado: "Rejeitado", arquivado: "Arquivado", duplicado: "Duplicado", recebido: "Recebido" };
  const ICONE = { esperado: "", faltando: "✕", com_alerta: "!", aguardando_cliente: "?", aprovado: "✓", rejeitado: "✕", arquivado: "–", duplicado: "2" };
  const SEV = { bloqueia: "Bloqueia", alerta: "Alerta", info: "Info" };
  const TIPO = { medido: "Medido", estimado: "Estimado", zero_confirmado: "Zero confirmado" };

  const selo = st => `<span class="selo s-${st}">${STATUS[st] || esc(st)}</span>`;
  const tile = (st, href, dica) => href
    ? `<a class="tile t-${st}" href="${href}" title="${esc(dica)}" aria-label="${esc(dica)}">${ICONE[st]}</a>`
    : `<span class="tile t-${st}" aria-hidden="true">${ICONE[st]}</span>`;
  const dataBR = d => d ? new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`)) : "—";
  const dataHora = iso => iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";
  const valor = (v, u) => `${esc(typeof v === "number" ? N.fmt(v) : v)}${u ? "&nbsp;" + esc(u) : ""}`;
  const opcoes = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? " selected" : ""}>${esc(t)}</option>`).join("");
  const nomeUnidade = id => M.unidade(S().config(), id)?.nome || id;
  const nomeTipo = (id, longo) => { const f = M.fonte(S().catalogo(), id); return f ? (longo ? f.nome : f.curto) : id; };
  const nomeItem = it => `${nomeUnidade(it.unidade)}, ${nomeTipo(it.fonte)}, ${N.nomeMes(it.periodo)}`;
  const itemHTML = it => `<span class="item"><strong>${esc(nomeUnidade(it.unidade))}</strong><span>${esc(nomeTipo(it.fonte))}</span><span class="mes">${N.nomeMes(it.periodo)}</span></span>`;
  const alertaHTML = a => `<li class="alerta a-${a.sev}"><span class="sev">${SEV[a.sev]}</span><span><strong>${esc(R.NOME[a.regra])}</strong> ${esc(a.msg)}</span></li>`;
  const pode = acao => A.pode(S().usuario(), acao);
  const alcanca = it => A.alcanca(S().usuario(), S().config(), it.unidade, it.fonte);
  const cabecalho = (titulo, sub, acoes = "") =>
    `<header class="topo-pagina"><div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${acoes ? `<div class="acoes">${acoes}</div>` : ""}</header>`;
  const vazio = (titulo, texto, acao = "") => `<section class="vazio">${marca(44)}<h2>${titulo}</h2><p>${texto}</p>${acao}</section>`;
  // A marca: a grade do inventário, com a diagonal de dados conferidos em cobalto.
  const marca = (tam = 28) => `<svg class="marca" width="${tam}" height="${tam}" viewBox="0 0 22 22" aria-hidden="true">${[0, 1, 2].flatMap(l => [0, 1, 2]
    .map(c => `<rect x="${c * 8}" y="${l * 8}" width="6" height="6" rx="1.5" class="${l + c === 2 ? "m-ok" : "m-dado"}"/>`)).join("")}</svg>`;
  // Filtros e estado ficam na URL (#dados?u=TAQ&s=com_alerta): dá para voltar, copiar e abrir em outra aba.
  const query = () => { const i = location.hash.indexOf("?"); return Object.fromEntries(new URLSearchParams(i >= 0 ? location.hash.slice(i + 1) : "")); };
  const comQuery = (rota, q) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString(); return `#${rota}${s ? "?" + s : ""}`; };

  // Rascunho de e-mail para um responsável (base do slide 6): um item por linha, com o pedido de cada pendência.
  function email(pessoa, itens) {
    return [`Olá, ${pessoa ? pessoa.nome : "equipe"}!`, "",
      `Conferimos os dados recebidos e precisamos da sua ajuda com ${itens.length} ${itens.length === 1 ? "item" : "itens"}:`, "",
      ...itens.map(i => `• ${i.nome}: ${i.pedidos.join(" ")}`), "",
      "Você pode responder entrando no Ecorganiza ou na planilha de pendências anexa. Conferindo mês a mês, resolvemos tudo enquanto as contas e notas ainda estão à mão.", "",
      "Obrigado!", "Equipe ESG Now"].join("\n");
  }

  E.telas.comum = { esc, STATUS, ICONE, SEV, TIPO, selo, tile, dataBR, dataHora, valor, opcoes, nomeUnidade, nomeTipo, nomeItem, itemHTML,
    alertaHTML, pode, alcanca, cabecalho, vazio, marca, query, comQuery, email };
})(Ecorganiza);
