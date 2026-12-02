// Planilha .xlsx formatada de verdade: cabeçalho colorido, linha congelada, filtro, larguras, formatos de número e de mês.
// O SheetJS Community lê qualquer planilha, mas não grava estilos. Por isso o XML do Excel é montado aqui
// e só o zip vem do SheetJS (XLSX.CFB, já incluído no vendor).
//
// Uma aba é { nome, cor?, colunas: [{ titulo, largura, formato: "texto" | "numero" | "mes" }], linhas, filtro? }.
// Cada linha é { tipo: "titulo" | "subtitulo" | "nota" | "grupo" | "cabecalho" | "dado" | "total" | "vazia", valores, fundo? };
// um valor pode ser { v, fundo } para pintar só aquela célula. fundo: "falta" | "alerta" | "grupo".
(function (E) {
  const COR = { acao: "FF1F2DE6", tinta: "FF0B0C0E", suave: "FF5D6470", linha: "FFD5D9E0", forte: "FF8E939D", branco: "FFFFFFFF",
    grupo: "FFEEF0F3", falta: "FFFDE2DF", alerta: "FFFFEFC7", texto_falta: "FFB0241C", texto_alerta: "FF8A5300" };
  const FORMATOS = { 164: "#,##0.0##", 165: "mmm/yyyy" };   // 3 = "#,##0" já vem no Excel
  const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

  const xml = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const letra = i => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  // Mês "2026-05" vira data de verdade (1º dia do mês), mostrada como "mai/2026" e ordenável no filtro.
  const serial = p => (Date.UTC(+p.slice(0, 4), +p.slice(5, 7) - 1, 1) - Date.UTC(1899, 11, 30)) / 86400000;
  const nomeAba = s => String(s).replace(/[[\]:*?/\\]/g, " ").slice(0, 31);

  // Estilos criados sob demanda: cada combinação de fonte, fundo, borda, formato e alinhamento vira um índice.
  function catalogoDeEstilos() {
    const fontes = [], fundos = ["none", "gray125"], bordas = [{}], xfs = [];
    const indice = (lista, item) => {
      const k = JSON.stringify(item), i = lista.findIndex(x => JSON.stringify(x) === k);
      return i >= 0 ? i : lista.push(item) - 1;
    };
    indice(fontes, { negrito: false, tam: 11, cor: COR.tinta });
    xfs.push({ fonte: 0, fundo: 0, borda: 0, formato: 0 });
    const estilo = ({ negrito = false, tam = 11, cor = COR.tinta, fundo = null, borda = null, formato = 0, h = null, quebra = false }) =>
      indice(xfs, { fonte: indice(fontes, { negrito, tam, cor }), fundo: fundo ? indice(fundos, fundo) : 0,
        borda: borda ? indice(bordas, borda) : 0, formato, h, quebra });
    const gerar = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet ${NS}>
<numFmts count="${Object.keys(FORMATOS).length}">${Object.entries(FORMATOS).map(([id, f]) => `<numFmt numFmtId="${id}" formatCode="${xml(f)}"/>`).join("")}</numFmts>
<fonts count="${fontes.length}">${fontes.map(f => `<font>${f.negrito ? "<b/>" : ""}<sz val="${f.tam}"/><color rgb="${f.cor}"/><name val="Calibri"/><family val="2"/></font>`).join("")}</fonts>
<fills count="${fundos.length}">${fundos.map(c => c === "none" || c === "gray125" ? `<fill><patternFill patternType="${c}"/></fill>`
    : `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`).join("")}</fills>
<borders count="${bordas.length}">${bordas.map(b => `<border><left/><right/>${b.cima ? `<top style="thin"><color rgb="${b.cima}"/></top>` : "<top/>"}${b.baixo ? `<bottom style="thin"><color rgb="${b.baixo}"/></bottom>` : "<bottom/>"}<diagonal/></border>`).join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.map(x => `<xf numFmtId="${x.formato}" fontId="${x.fonte}" fillId="${x.fundo}" borderId="${x.borda}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${x.h ? ` horizontal="${x.h}"` : ""}${x.quebra ? ' wrapText="1"' : ""}/></xf>`).join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
    return { estilo, gerar };
  }

  function folha(aba, i, est) {
    const n = aba.colunas.length, ultima = letra(n - 1), linhas = [], juntas = [];
    let r = 0, cabecalho = 0;
    const borda = { baixo: COR.linha };
    const estiloDe = (tipo, col, valor, fundo) => {
      const fd = fundo ? COR[fundo] : null, num = typeof valor === "number";
      switch (tipo) {
        case "titulo": return est.estilo({ negrito: true, tam: 15 });
        case "subtitulo": return est.estilo({ cor: COR.suave, tam: 10 });
        case "nota": return est.estilo({ cor: COR.suave, tam: 10, quebra: true });
        case "grupo": return est.estilo({ negrito: true, tam: 12, fundo: COR.grupo });
        case "cabecalho": return est.estilo({ negrito: true, cor: COR.branco, fundo: COR.acao, quebra: true, h: col.formato === "texto" || !col.formato ? null : "center" });
      }
      const negrito = tipo === "total", b = tipo === "total" ? { cima: COR.forte, baixo: COR.linha } : borda;
      const cor = fundo === "falta" ? COR.texto_falta : fundo === "alerta" ? COR.texto_alerta : COR.tinta;
      if (col.formato === "mes" && num) return est.estilo({ negrito, cor, fundo: fd, borda: b, formato: 165, h: "center" });
      if (num) return est.estilo({ negrito, cor, fundo: fd, borda: b, formato: Number.isInteger(valor) ? 3 : 164, h: "right" });
      return est.estilo({ negrito, cor, fundo: fd, borda: b, h: col.formato === "numero" || col.formato === "mes" ? "center" : null, quebra: col.quebra });
    };
    for (const l of aba.linhas) {
      r++;
      const altura = { titulo: 28, cabecalho: 30, grupo: 22 }[l.tipo];
      if (l.tipo === "vazia") { linhas.push(`<row r="${r}"/>`); continue; }
      if (l.tipo === "cabecalho" && !cabecalho) cabecalho = r;
      const valores = l.tipo === "titulo" || l.tipo === "subtitulo" || l.tipo === "nota" || l.tipo === "grupo" ? [l.valores[0]] : l.valores;
      if (valores.length === 1 && n > 1 && l.tipo !== "dado" && l.tipo !== "total" && l.tipo !== "cabecalho") juntas.push(`A${r}:${ultima}${r}`);
      const celulas = aba.colunas.map((col, c) => {
        const bruto = valores[c], obj = bruto !== null && typeof bruto === "object";
        const v = obj ? bruto.v : bruto, fundo = (obj && bruto.fundo) || l.fundo;
        const valor = col.formato === "mes" && typeof v === "string" && /^\d{4}-\d{2}$/.test(v) ? serial(v) : v;
        const s = estiloDe(l.tipo, col, valor, fundo), ref = letra(c) + r;
        if (valor === null || valor === undefined || valor === "") return `<c r="${ref}" s="${s}"/>`;
        if (typeof valor === "number") return `<c r="${ref}" s="${s}"><v>${valor}</v></c>`;
        return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(valor)}</t></is></c>`;
      });
      linhas.push(`<row r="${r}"${altura ? ` ht="${altura}" customHeight="1"` : ""}>${celulas.join("")}</row>`);
    }
    const filtro = aba.filtro && cabecalho ? `${"A" + cabecalho}:${ultima}${Math.max(r, cabecalho)}` : null;
    const congela = cabecalho && aba.congelar !== false
      ? `<pane ySplit="${cabecalho}" topLeftCell="A${cabecalho + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${cabecalho + 1}" sqref="A${cabecalho + 1}"/>` : "";
    const corpo = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet ${NS}>
<sheetPr>${aba.cor ? `<tabColor rgb="${COR[aba.cor] || aba.cor}"/>` : ""}<pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:${ultima}${Math.max(r, 1)}"/>
<sheetViews><sheetView showGridLines="0" workbookViewId="0"${i === 0 ? ' tabSelected="1"' : ""}>${congela}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="18" customHeight="1"/>
<cols>${aba.colunas.map((col, c) => `<col min="${c + 1}" max="${c + 1}" width="${col.largura || 14}" customWidth="1"/>`).join("")}</cols>
<sheetData>${linhas.join("")}</sheetData>
${filtro ? `<autoFilter ref="${filtro}"/>` : ""}${juntas.length ? `<mergeCells count="${juntas.length}">${juntas.map(j => `<mergeCell ref="${j}"/>`).join("")}</mergeCells>` : ""}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
    return { corpo, filtro };
  }

  // Devolve os bytes do .xlsx (Uint8Array), prontos para baixar ou gravar.
  function gerar(abas) {
    const est = catalogoDeEstilos(), utf8 = s => new TextEncoder().encode(s);
    const folhas = abas.map((a, i) => folha(a, i, est)), nomes = abas.map(a => nomeAba(a.nome));
    const zip = XLSX.CFB.utils.cfb_new({ root: "R" }), add = (caminho, texto) => XLSX.CFB.utils.cfb_add(zip, caminho, utf8(texto));
    const cabecalhoXML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    add("[Content_Types].xml", `${cabecalhoXML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
</Types>`);
    add("_rels/.rels", `${cabecalhoXML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    const nomesDefinidos = folhas.map((f, i) => f.filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(nomes[i].replace(/'/g, "''"))}'!${f.filtro.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : "").join("");
    add("xl/workbook.xml", `${cabecalhoXML}<workbook ${NS}><bookViews><workbookView activeTab="0"/></bookViews>
<sheets>${nomes.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
${nomesDefinidos ? `<definedNames>${nomesDefinidos}</definedNames>` : ""}</workbook>`);
    add("xl/_rels/workbook.xml.rels", `${cabecalhoXML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}
<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    folhas.forEach((f, i) => add(`xl/worksheets/sheet${i + 1}.xml`, f.corpo));
    add("xl/styles.xml", est.gerar());   // por último: as folhas criaram os estilos que usam
    return XLSX.CFB.write(zip, { fileType: "zip", type: "array", compression: true });
  }

  function baixar(abas, arquivo) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([gerar(abas)], { type: MIME }));
    a.download = arquivo;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  E.servicos.planilha = { gerar, baixar };
})(Ecorganiza);
