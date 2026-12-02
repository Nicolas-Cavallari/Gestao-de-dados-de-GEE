// Normalização: nomes por alias, números em pt-BR, meses, datas do Excel e unidades de medida.
// Nunca altera o valor original: só calcula o valor padronizado ao lado dele.
(function (E) {
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const doisDig = n => String(n).padStart(2, "0");

  // Texto comparável: sem acentos, maiúsculas e espaços extras ("Parobe" = "Parobé").
  const chaveTexto = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const semParenteses = s => String(s ?? "").replace(/\s*\(.*\)\s*$/, "");

  // Acha o item pelo id, nome, aliases ou pelo nome sem parênteses ("Marta (Financeiro)" → Marta).
  function resolver(lista, texto) {
    const alvos = new Set([chaveTexto(texto), chaveTexto(semParenteses(texto))].filter(Boolean));
    return lista.find(it => [it.id, it.nome, ...(it.aliases || [])].some(n => alvos.has(chaveTexto(n)))) || null;
  }

  // Número da célula. "1.234" é ambíguo (milhar ou decimal?): volta null com o motivo, para a R03 perguntar.
  function lerNumero(v) {
    if (typeof v === "number") return Number.isFinite(v) ? { valor: v } : { valor: null, motivo: "não é um número" };
    const s = String(v ?? "").replace(/\s/g, "");
    if (!s) return { valor: null, motivo: "está vazia" };
    if (/^-?\d+(,\d+)?$/.test(s)) return { valor: Number(s.replace(",", ".")) };                              // 3,1
    if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) return { valor: Number(s.replace(/\./g, "").replace(",", ".")) }; // 63.400,5
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) return { valor: null, motivo: "é ambígua (ponto de milhar ou decimal?)" }; // 1.234
    if (/^-?\d+\.\d+$/.test(s)) return { valor: Number(s) };                                                  // 63.4
    return { valor: null, motivo: "não é um número" };
  }

  // Data serial do Excel (46127) → "2026-04-15".
  const dataDoExcel = serial => new Date(Math.round((serial - 25569) * 86400000)).toISOString().slice(0, 10);

  // Mês de referência → "AAAA-MM". Aceita "jan/2026", "01/2026", "2026-01" e data do Excel.
  function lerPeriodo(v) {
    if (typeof v === "number") return dataDoExcel(v).slice(0, 7);
    const s = chaveTexto(v);
    let m = s.match(/^([a-z]{3})[a-z]*\s?[\/-]?\s?(\d{4})$/);
    if (m && MESES.includes(m[1])) return `${m[2]}-${doisDig(MESES.indexOf(m[1]) + 1)}`;
    m = s.match(/^(\d{1,2})\/(\d{4})$/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${doisDig(m[1])}`;
    m = s.match(/^(\d{4})-(\d{2})(-\d{2})?$/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}-${m[2]}`;
    return null;
  }

  // Data → "AAAA-MM-DD". Aceita serial do Excel, "2026-04-15" e "15/04/2026".
  function lerData(v) {
    if (typeof v === "number") return dataDoExcel(v);
    const s = String(v ?? "").trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? `${m[3]}-${doisDig(m[2])}-${doisDig(m[1])}` : null;
  }

  const chaveUnidade = u => String(u ?? "").trim().toLowerCase().replace("³", "3");

  // Unidade informada → unidade aceita pela fonte. grafia: escrita diferente (kwh); conversao: não é a unidade padrão.
  function normalizarUnidade(fonte, texto) {
    const canonica = Object.keys(fonte.conversoes).find(k => chaveUnidade(k) === chaveUnidade(texto));
    if (!canonica) return { ok: false };
    return { ok: true, canonica, fator: fonte.conversoes[canonica],
      grafia: String(texto ?? "").trim() !== canonica, conversao: canonica !== fonte.unidade_padrao };
  }

  const arredondar = x => Math.round(x * 1e6) / 1e6;   // 63,4 × 1000 sem virar 63400,00000000001
  const fmt = (n, casas = 3) => typeof n === "number" ? n.toLocaleString("pt-BR", { maximumFractionDigits: casas }) : String(n ?? "");

  // Valor na unidade padrão da fonte; null quando não dá para padronizar (texto no lugar do número, unidade estranha).
  function normalizar(fonte, valorOriginal, unidadeOriginal) {
    const num = lerNumero(valorOriginal), unidade = normalizarUnidade(fonte, unidadeOriginal);
    const valor = num.valor !== null && unidade.ok ? arredondar(num.valor * unidade.fator) : null;
    const regra = unidade.ok && unidade.conversao ? `1 ${unidade.canonica} = ${fmt(unidade.fator)} ${fonte.unidade_padrao}` : null;
    return { numero: num.valor, motivo: num.motivo, unidade, valor, regra };
  }

  const nomeMes = p => p ? `${MESES[Number(p.slice(5, 7)) - 1]}/${p.slice(0, 4)}` : "—";
  const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const nomeMesLongo = p => p ? `${MESES_LONGOS[Number(p.slice(5, 7)) - 1]} de ${p.slice(0, 4)}` : "—";
  // Identificador a partir de um nome: "Vale Sul Calçados" → "vale-sul-calcados".
  const slug = s => chaveTexto(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";

  E.nucleo.normalizacao = { MESES, chaveTexto, semParenteses, resolver, lerNumero, lerPeriodo, lerData, normalizarUnidade, normalizar, fmt,
    nomeMes, nomeMesLongo, slug };
})(Ecorganiza);
