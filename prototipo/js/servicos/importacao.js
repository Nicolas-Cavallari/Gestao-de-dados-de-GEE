// Importação de planilhas com SheetJS (docs/mapa/01 §5). Aceita qualquer layout: o assistente propõe o mapa de colunas
// e a estrutura, a pessoa confirma. O modelo do Ecorganiza (com a coluna "chave") atualiza item a item, sem duplicar.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, X = E.nucleo.estrutura, A = E.nucleo.acesso, S = () => E.servicos.estado;
  const EXTRAS = ["gas", "equipamento", "motivo", "ordem_servico", "kg_recuperados"];
  const PREMISSA = "Comprovante na pasta do cliente (premissa da demo, D9)";

  async function lerArquivo(arquivo) {
    return lerPlanilha(XLSX.read(new Uint8Array(await arquivo.arrayBuffer()), { type: "array" }), arquivo.name);
  }

  // A linha de cabeçalho é a que tem mais nomes de campo conhecidos entre as 10 primeiras (há planilhas com título em cima).
  function lerAba(ws) {
    const grade = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true, blankrows: false });
    let topo = { r: 0, n: -1 };
    for (let r = 0; r < Math.min(10, grade.length); r++) {
      const n = Object.keys(X.sugerirMapeamento(grade[r].map(c => String(c)))).length;
      if (n > topo.n) topo = { r, n };
    }
    const cab = (grade[topo.r] || []).map((c, j) => String(c).trim() || `Coluna ${j + 1}`);
    const linhas = grade.slice(topo.r + 1).map((l, i) => ({ l, n: topo.r + i + 2 })).filter(({ l }) => l.some(v => String(v).trim() !== ""))
      .map(({ l, n }) => ({ __linha: n, ...Object.fromEntries(cab.map((h, j) => [h, l[j] ?? ""])) }));
    return { cabecalhos: cab, linhas, campos: Math.max(0, topo.n) };
  }

  function lerPlanilha(wb, arquivo) {
    const abas = wb.SheetNames.map(nome => ({ nome, ...lerAba(wb.Sheets[nome]) }));
    const textos = wb.SheetNames.flatMap(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }).flat()).filter(v => typeof v === "string" && v.trim());
    const aba = abas.slice().sort((a, b) => b.campos - a.campos || b.linhas.length - a.linhas.length)[0];
    if (!aba || aba.campos < 3) throw new Error("Não achamos uma tabela de dados nesta planilha. Confira se há uma linha de cabeçalho com unidade, mês, tipo e quantidade.");
    return { arquivo, abas: abas.map(a => a.nome), aba: aba.nome, cabecalhos: aba.cabecalhos, linhas: aba.linhas, textos,
      mapa: X.sugerirMapeamento(aba.cabecalhos), modelo: aba.cabecalhos.map(N.chaveTexto).includes("chave") };
  }

  const normalizarGas = bruto => E.dados.gases.find(g => N.chaveTexto(g.id).replace("-", "") === N.chaveTexto(bruto).replace("-", ""))?.id || bruto.toUpperCase();
  const tipoDoValor = (texto, numero) => {
    const t = N.chaveTexto(texto);
    return t.startsWith("estim") ? "estimado" : t.startsWith("zero") || numero === 0 ? "zero_confirmado" : "medido";
  };
  const novoResumo = (leitura, formato) => ({ arquivo: leitura.arquivo, aba: leitura.aba, formato, empresa: S().config().empresa.id, em: new Date().toISOString(),
    linhas: leitura.linhas.length, criados: 0, atualizados: 0, complementados: 0, sem_alteracao: 0, em_branco: 0, ja_importados: 0, ignoradas: 0, quarentena: [] });
  // Reimportar o mesmo arquivo não duplica: a origem (arquivo + linha) já está em algum registro ou versão.
  const jaVeio = (arquivo, linha) => S().registros().some(r => [r.origem, ...r.versoes.map(v => v.origem)]
    .some(o => o.arquivo === arquivo && String(o.linha) === String(linha)));

  function fechar(resumo, tocados, chaves) {
    const av = S().reavaliar(), alertas = {};
    for (const reg of tocados) for (const a of reg.alertas) if (!a.explicado) alertas[a.regra] = (alertas[a.regra] || 0) + 1;
    Object.assign(resumo, { combinacoes: Object.keys(chaves).length, duplicadas: Object.values(chaves).filter(q => q > 1).length,
      faltando: av.faltantes.length, alertas });
    S().registrarImportacao(resumo);
    return resumo;
  }

  // Planilha "como chegou" (qualquer layout), com o mapa de colunas confirmado no assistente.
  function importarLinhas(leitura, { mapa = leitura.mapa, premissa = true } = {}) {
    if (!A.pode(S().usuario(), "importar")) throw new Error("Seu perfil não pode importar planilhas.");
    const cfg = S().config(), cat = S().catalogo(), resumo = novoResumo(leitura, "planilha"), tocados = new Set(), chaves = {};
    const ler = (l, c) => (mapa[c] ? l[mapa[c]] : "") ?? "";
    for (const l of leitura.linhas) {
      const n = l.__linha, textoFonte = String(ler(l, "fonte")).trim();
      if (!String(ler(l, "unidade")).trim() && !textoFonte) { resumo.em_branco++; continue; }
      const apelido = cfg.apelidos_fontes?.[N.chaveTexto(textoFonte)];
      if (apelido === X.IGNORAR) { resumo.ignoradas++; continue; }
      const u = N.resolver(cfg.unidades, ler(l, "unidade")), f = apelido ? M.fonte(cat, apelido) : N.resolver(cat, textoFonte), periodo = N.lerPeriodo(ler(l, "periodo"));
      if (!u || !f || !periodo) {
        resumo.quarentena.push({ linha: n, motivo: !u ? `R13: unidade “${ler(l, "unidade")}” não reconhecida` : !f ? `R13: tipo “${textoFonte}” não reconhecido` : `R13: mês “${ler(l, "periodo")}” não reconhecido` });
        continue;
      }
      const linha = mapa.id ? ler(l, "id") : n;
      if (jaVeio(leitura.arquivo, linha)) { resumo.ja_importados++; continue; }
      const numero = N.lerNumero(ler(l, "quantidade")).valor, gas = textoFonte.match(/R-?\d{2,3}[A-Z]?/i);
      const chave = M.chave(cfg.empresa.id, u.id, f.id, periodo);
      chaves[chave] = (chaves[chave] || 0) + 1;
      tocados.add(S().criar({
        unidade: u.id, fonte: f.id, periodo, valor_original: ler(l, "quantidade"), unidade_original: String(ler(l, "unidade_medida")).trim() || f.unidade_padrao,
        tipo_valor: tipoDoValor("", numero), observacao: String(ler(l, "observacao")).trim(),
        extras: f.exige_os && gas ? { gas: normalizarGas(gas[0]) } : {},
        evidencias: premissa && numero > 0 ? [{ nome: PREMISSA, nivel: "B", premissa: true }] : [],
        origem: { enviado_por: N.resolver(cfg.pessoas, ler(l, "enviado_por"))?.id || null, remetente: String(ler(l, "enviado_por")).trim(),
          canal: String(ler(l, "canal")).trim() || "Planilha", recebido_em: N.lerData(ler(l, "recebido_em")), arquivo: leitura.arquivo, linha }
      }));
      resumo.criados++;
    }
    return fechar(resumo, tocados, chaves);
  }

  // Modelo do Ecorganiza (modelo de coleta ou planilha de pendências respondida): cada linha atualiza o seu item.
  // Um responsável pode reimportar a planilha dele: linhas de outro setor vão para a quarentena.
  function importarModelo(leitura) {
    const cfg = S().config(), cat = S().catalogo(), resumo = novoResumo(leitura, "modelo"), tocados = new Set(), chaves = {};
    for (const l of leitura.linhas) {
      const lerC = c => { const k = leitura.cabecalhos.find(h => N.chaveTexto(h) === c); return k ? l[k] ?? "" : ""; };
      const n = l.__linha, ch = String(lerC("chave")).trim();
      const p = ch ? M.partes(ch) : { empresa: cfg.empresa.id, unidade: N.resolver(cfg.unidades, lerC("unidade"))?.id, fonte: N.resolver(cat, lerC("fonte"))?.id, periodo: N.lerPeriodo(lerC("periodo")) };
      if (p.empresa !== cfg.empresa.id) { resumo.quarentena.push({ linha: n, motivo: `Linha de outra empresa (${p.empresa}): troque a empresa antes de importar` }); continue; }
      if (!M.unidade(cfg, p.unidade) || !M.fonte(cat, p.fonte) || !p.periodo) { resumo.quarentena.push({ linha: n, motivo: "R13: unidade, tipo ou mês não reconhecidos" }); continue; }
      const qtd = lerC("quantidade"), evid = String(lerC("evidencia")).trim();
      const extras = Object.fromEntries(EXTRAS.map(c => [c, lerC(c)]).filter(([, v]) => String(v).trim() !== ""));
      const d = { unidade: p.unidade, fonte: p.fonte, periodo: p.periodo, valor_original: String(qtd).trim() === "" ? undefined : qtd,
        unidade_original: String(lerC("unidade_medida")).trim() || M.fonte(cat, p.fonte).unidade_padrao,
        tipo_valor: tipoDoValor(lerC("tipo_valor"), N.lerNumero(qtd).valor), observacao: String(lerC("observacao")).trim(), extras,
        evidencias: evid ? [{ nome: evid, nivel: "A" }] : [],
        origem: { enviado_por: N.resolver(cfg.pessoas, lerC("enviado_por"))?.id || null, remetente: String(lerC("enviado_por")).trim(),
          canal: "Modelo Ecorganiza", recebido_em: N.lerData(lerC("recebido_em")) || S().hoje(), arquivo: leitura.arquivo, linha: n } };
      if (d.valor_original === undefined && !d.evidencias.length && !Object.keys(extras).length) { resumo.em_branco++; continue; }
      let r;
      try { r = S().receber(d); } catch (erro) { resumo.quarentena.push({ linha: n, motivo: erro.message }); continue; }
      if (r.resultado === "ambiguo") { resumo.quarentena.push({ linha: n, motivo: "Item com duplicidade aberta: escolha o registro válido antes" }); continue; }
      if (r.resultado === "vazio") { resumo.quarentena.push({ linha: n, motivo: "Quantidade em branco para um item que ainda não tem registro" }); continue; }
      const k = M.chave(cfg.empresa.id, p.unidade, p.fonte, p.periodo);
      chaves[k] = (chaves[k] || 0) + 1;
      resumo[{ criado: "criados", atualizado: "atualizados", complementado: "complementados", sem_alteracao: "sem_alteracao" }[r.resultado]]++;
      tocados.add(r.reg);
    }
    return fechar(resumo, tocados, chaves);
  }

  E.servicos.importacao = { lerArquivo, lerPlanilha, importarLinhas, importarModelo, PREMISSA };
})(Ecorganiza);
