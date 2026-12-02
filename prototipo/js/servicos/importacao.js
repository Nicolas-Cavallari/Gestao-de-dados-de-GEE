// Importação de planilhas com SheetJS (docs/mapa/01 §5).
// Dois formatos: o do kit (como os dados chegaram: nomes livres, sem comprovante) e o modelo do Ecorganiza (chave por item).
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, S = () => E.servicos.estado;
  const EXTRAS = ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"];
  const PREMISSA = "Comprovante na pasta do cliente (premissa da demo, D9)";

  async function importarArquivo(arquivo) {
    const wb = XLSX.read(new Uint8Array(await arquivo.arrayBuffer()), { type: "array" });
    return importarPlanilha(wb, arquivo.name);
  }

  // Usa a primeira aba com cabeçalho reconhecido (o kit tem a aba "Leia-me" antes dos dados).
  function importarPlanilha(wb, arquivo) {
    for (const aba of wb.SheetNames) {
      const linhas = XLSX.utils.sheet_to_json(wb.Sheets[aba], { defval: "", raw: true });
      const formato = detectar(linhas);
      if (formato) return importarLinhas(linhas, formato, arquivo);
    }
    throw new Error("Formato não reconhecido. Use a planilha do kit ou um modelo exportado pelo Ecorganiza.");
  }

  // Lê colunas pelo nome normalizado ("Observação do cliente" → "observacao do cliente").
  function leitor(linha) {
    const m = {};
    for (const [k, v] of Object.entries(linha)) m[N.chaveTexto(k)] = v;
    return coluna => m[coluna] ?? "";
  }
  function detectar(linhas) {
    if (!linhas.length) return null;
    const cab = Object.keys(linhas[0]).map(N.chaveTexto);
    if (cab.includes("chave")) return "modelo";
    if (["unidade", "mes", "fonte", "quantidade"].every(c => cab.includes(c))) return "kit";
    return null;
  }
  function tipoDoValor(texto, numero) {
    const t = N.chaveTexto(texto);
    if (t.startsWith("estim")) return "estimado";
    if (t.startsWith("zero") || numero === 0) return "zero_confirmado";
    return "medido";
  }

  function doKit(ler, cfg, arquivo) {
    const u = N.resolver(cfg.unidades, ler("unidade")), f = N.resolver(E.dados.catalogo, ler("fonte")), periodo = N.lerPeriodo(ler("mes"));
    if (!u) return { erro: `R13: unidade "${ler("unidade")}" não reconhecida` };
    if (!f) return { erro: `R13: fonte "${ler("fonte")}" não reconhecida` };
    if (!periodo) return { erro: `R13: mês "${ler("mes")}" não reconhecido` };
    const numero = N.lerNumero(ler("quantidade")).valor, gas = String(ler("fonte")).match(/R-?\d{2,3}[A-Z]?/i);
    return { dados: {
      unidade: u.id, fonte: f.id, periodo, valor_original: ler("quantidade"), unidade_original: String(ler("unidade de medida")).trim(),
      tipo_valor: tipoDoValor("", numero), observacao: String(ler("observacao do cliente")).trim(),
      extras: f.exige_os && gas ? { gas: gas[0].toUpperCase().replace(/^R(\d)/, "R-$1") } : {},
      evidencias: numero > 0 ? [{ nome: PREMISSA, nivel: "B", premissa: true }] : [],
      origem: { enviado_por: N.resolver(cfg.pessoas, ler("enviado por"))?.id || null, remetente: String(ler("enviado por")),
        canal: String(ler("canal")), recebido_em: N.lerData(ler("recebido em")), arquivo, linha: ler("id") }
    } };
  }

  function doModelo(ler, cfg, arquivo, linha) {
    const ch = String(ler("chave")).trim(), cat = E.dados.catalogo;
    const p = ch ? M.partes(ch) : { empresa: cfg.empresa.id, unidade: N.resolver(cfg.unidades, ler("unidade"))?.id,
      fonte: N.resolver(cat, ler("fonte"))?.id, periodo: N.lerPeriodo(ler("periodo")) };
    if (p.empresa !== cfg.empresa.id) return { erro: `Linha de outra empresa (${p.empresa}): troque a empresa no topo antes de importar` };
    if (!M.unidade(cfg, p.unidade) || !M.fonte(cat, p.fonte) || !p.periodo) return { erro: "R13: unidade, fonte ou mês não reconhecidos" };
    const qtd = ler("quantidade"), evid = String(ler("evidencia")).trim();
    return { dados: {
      unidade: p.unidade, fonte: p.fonte, periodo: p.periodo, valor_original: String(qtd).trim() === "" ? undefined : qtd,
      unidade_original: String(ler("unidade_medida")).trim() || M.fonte(cat, p.fonte).unidade_padrao,
      tipo_valor: tipoDoValor(ler("tipo_valor"), N.lerNumero(qtd).valor), observacao: String(ler("observacao")).trim(),
      extras: Object.fromEntries(EXTRAS.map(c => [c, ler(c)]).filter(([, v]) => String(v).trim() !== "")),
      evidencias: evid ? [{ nome: evid, nivel: "A" }] : [],
      origem: { enviado_por: N.resolver(cfg.pessoas, ler("enviado_por"))?.id || null, remetente: String(ler("enviado_por")),
        canal: "Modelo Ecorganiza", recebido_em: N.lerData(ler("recebido_em")) || S().hoje(), arquivo, linha }
    } };
  }

  function importarLinhas(linhas, formato, arquivo) {
    const cfg = S().config(), tocados = new Set(), chaves = {};
    const resumo = { arquivo, formato, empresa: cfg.empresa.id, em: new Date().toISOString(), linhas: linhas.length,
      criados: 0, atualizados: 0, complementados: 0, sem_alteracao: 0, em_branco: 0, ja_importados: 0, quarentena: [] };
    // Reimportar o mesmo arquivo do kit não duplica: a origem (arquivo + linha) já está em algum registro ou versão.
    const jaVeio = linha => S().registros().some(r => [r.origem, ...r.versoes.map(v => v.origem)]
      .some(o => o.arquivo === arquivo && String(o.linha) === String(linha)));

    for (const [i, linha] of linhas.entries()) {
      const n = i + 2, ler = leitor(linha);   // n: linha na planilha (a 1 é o cabeçalho)
      const { erro, dados } = formato === "kit" ? doKit(ler, cfg, arquivo) : doModelo(ler, cfg, arquivo, n);
      if (erro) { resumo.quarentena.push({ linha: n, motivo: erro }); continue; }
      if (formato === "modelo" && dados.valor_original === undefined && !dados.evidencias.length && !Object.keys(dados.extras).length) { resumo.em_branco++; continue; }
      if (formato === "kit" && jaVeio(dados.origem.linha)) { resumo.ja_importados++; continue; }
      const chave = M.chave(cfg.empresa.id, dados.unidade, dados.fonte, dados.periodo);
      chaves[chave] = (chaves[chave] || 0) + 1;
      if (formato === "kit") { tocados.add(S().criar(dados)); resumo.criados++; continue; }
      const r = S().receber(dados);
      if (r.resultado === "ambiguo") { resumo.quarentena.push({ linha: n, motivo: "Item com duplicidade aberta: escolha o registro válido no painel antes" }); continue; }
      if (r.resultado === "vazio") { resumo.quarentena.push({ linha: n, motivo: "Quantidade em branco para um item que ainda não tem registro" }); continue; }
      resumo[{ criado: "criados", atualizado: "atualizados", complementado: "complementados", sem_alteracao: "sem_alteracao" }[r.resultado]]++;
      tocados.add(r.reg);
    }

    const av = S().reavaliar(), alertas = {};
    for (const reg of tocados) for (const a of reg.alertas) if (!a.explicado) alertas[a.regra] = (alertas[a.regra] || 0) + 1;
    Object.assign(resumo, { combinacoes: Object.keys(chaves).length, duplicadas: Object.values(chaves).filter(q => q > 1).length,
      faltando: av.faltantes.length, alertas });
    S().registrarImportacao(resumo);
    return resumo;
  }

  E.servicos.importacao = { importarArquivo, importarPlanilha, importarLinhas };
})(Ecorganiza);
