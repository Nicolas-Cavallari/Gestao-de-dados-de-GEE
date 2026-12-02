// Peças comuns das telas. Tudo que vem de planilha passa por esc(): o conteúdo é de terceiros.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, A = E.nucleo.acesso, S = () => E.servicos.estado;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Situação de cada item (estado.itens): a cor diz o estado, a palavra confirma.
  const ESTADO = { ok: "Conferido", conferir: "Para conferir", duplicado: "Veio duas vezes", falta: "Faltando", futuro: "Ainda no prazo" };
  const PENDENTE = new Set(["falta", "conferir", "duplicado"]);

  const dataBR = d => d ? new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(new Date(`${String(d).slice(0, 10)}T00:00:00Z`)) : "—";
  const dataHora = iso => iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";
  const valor = (v, u) => `${esc(typeof v === "number" ? N.fmt(v) : v)}${u ? "&nbsp;" + esc(u) : ""}`;
  const opcoes = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? " selected" : ""}>${esc(t)}</option>`).join("");
  const nomeUnidade = id => M.unidade(S().config(), id)?.nome || id;
  const nomeTipo = (id, longo) => { const f = M.fonte(S().catalogo(), id); return f ? (longo ? f.nome : f.curto) : id; };
  const pode = acao => A.pode(S().usuario(), acao);
  const alcanca = it => A.alcanca(S().usuario(), S().config(), it.unidade, it.fonte);
  const cabecalho = (titulo, sub, acoes = "") =>
    `<header class="topo-pagina"><div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${acoes ? `<div class="acoes">${acoes}</div>` : ""}</header>`;
  const vazio = (titulo, texto, acao = "") => `<section class="vazio">${marca(44)}<h2>${titulo}</h2><p>${texto}</p>${acao}</section>`;
  // A marca: a grade do inventário, com a diagonal de dados conferidos em cobalto.
  const marca = (tam = 28) => `<svg class="marca" width="${tam}" height="${tam}" viewBox="0 0 22 22" aria-hidden="true">${[0, 1, 2].flatMap(l => [0, 1, 2]
    .map(c => `<rect x="${c * 8}" y="${l * 8}" width="6" height="6" rx="1.5" class="${l + c === 2 ? "m-ok" : "m-dado"}"/>`)).join("")}</svg>`;

  // Ícones de traço (24×24, desenhados aqui): mostram o que cada coisa é antes de qualquer texto.
  const ICONES = {
    planilha: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 3.5v17"/>',
    unidade: '<path d="M3.5 20.5V11l5 3v-3l5 3V5.5h4v15z"/><path d="M2.5 20.5h19"/>',
    tipo: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1 1 0 0 1 0 1.4l-7.7 7.7a1 1 0 0 1-1.4 0z"/><circle cx="8.3" cy="8.3" r="1.4"/>',
    pessoa: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c1.3-3.9 4.2-6 7.5-6s6.2 2.1 7.5 6"/>',
    mes: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alerta: '<path d="M12 4l9 15.5H3z"/><path d="M12 10v4M12 16.8v.2"/>',
    falta: '<rect x="4" y="4" width="16" height="16" rx="2.5" stroke-dasharray="3 2.6"/><path d="M12 8.5v7M8.5 12h7"/>',
    duas: '<rect x="8" y="8" width="12.5" height="12.5" rx="2"/><path d="M16 8V5.5A2 2 0 0 0 14 3.5H5.5a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2H8"/>',
    baixar: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15"/>',
    subir: '<path d="M12 15.5V4M7 9l5-5 5 5M4.5 19.5h15"/>',
    ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
    anterior: '<path d="M14.5 6l-6 6 6 6"/>',
    proximo: '<path d="M9.5 6l6 6-6 6"/>',
    sair: '<path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4M10 8l-4 4 4 4M6 12h10"/>',
    nuvem: '<path d="M7.5 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18.2 11a3.75 3.75 0 0 1-.7 7.5z"/>',
    lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    clipe: '<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L15 7"/>'
  };
  const icone = (nome, tam = 20) => `<svg class="ic" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome]}</svg>`;

  // Estado das telas na URL (#revisar?item=…): dá para voltar, recarregar e abrir em outra aba.
  const query = () => { const i = location.hash.indexOf("?"); return Object.fromEntries(new URLSearchParams(i >= 0 ? location.hash.slice(i + 1) : "")); };
  const comQuery = (rota, q) => { const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString(); return `#${rota}${s ? "?" + s : ""}`; };

  E.telas.comum = { esc, ESTADO, PENDENTE, dataBR, dataHora, valor, opcoes, nomeUnidade, nomeTipo, pode, alcanca, cabecalho, vazio, marca, icone, query, comQuery };
})(Ecorganiza);
