// Importação de planilhas com SheetJS (docs/mapa/01 §5). Aceita qualquer layout: o assistente propõe o mapa de colunas
// e a estrutura, a pessoa confirma. Importar de novo (a planilha do mês seguinte, ou a mesma corrigida) atualiza
// o que já existe em vez de duplicar: valor igual não muda nada, valor diferente vira versão nova, mês novo entra.
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz, X = E.nucleo.estrutura, A = E.nucleo.acesso, R = E.nucleo.regras, S = () => E.servicos.estado;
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
    return { cabecalhos: cab, linhas, campos: Math.max(0, topo.n), topo: topo.r + 1 };
  }

  function lerPlanilha(wb, arquivo) {
    const abas = wb.SheetNames.map(nome => ({ nome, ...lerAba(wb.Sheets[nome]) }));
    const textos = wb.SheetNames.flatMap(n => XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "" }).flat()).filter(v => typeof v === "string" && v.trim());
    const aba = abas.slice().sort((a, b) => b.campos - a.campos || b.linhas.length - a.linhas.length)[0];
    if (!aba || aba.campos < 3) throw new Error("Não achamos uma tabela de dados nesta planilha. Ela precisa de uma linha de cabeçalho com unidade, mês, tipo e quantidade.");
    return { arquivo, abas: abas.map(a => a.nome), aba: aba.nome, cabecalhos: aba.cabecalhos, linhas: aba.linhas, linhaCabecalho: aba.topo,
      textos, mapa: X.sugerirMapeamento(aba.cabecalhos) };
  }

  const normalizarGas = bruto => E.dados.gases.find(g => N.chaveTexto(g.id).replace("-", "") === N.chaveTexto(bruto).replace("-", ""))?.id || bruto.toUpperCase();
  // Reimportar o mesmo arquivo não duplica: a origem (arquivo + linha) já está em algum registro ou versão.
  const jaVeio = (arquivo, linha) => S().registros().some(r => [r.origem, ...r.versoes.map(v => v.origem)]
    .some(o => o.arquivo === arquivo && String(o.linha) === String(linha)));
  // A linha como estava na planilha, para mostrar depois "onde está" o dado. Datas do Excel viram dd/mm/aaaa.
  const bruto = (l, mapa) => Object.fromEntries(Object.entries(l).filter(([h]) => h !== "__linha")
    .map(([h, v]) => [h, h === mapa.recebido_em && typeof v === "number" && N.lerData(v) ? N.lerData(v).split("-").reverse().join("/") : v]));

  // Planilha "como chegou" (qualquer layout), com o mapa de colunas confirmado no assistente.
  function importarLinhas(leitura, { mapa = leitura.mapa, premissa = true } = {}) {
    if (!A.pode(S().usuario(), "importar")) throw new Error("Seu perfil não pode importar planilhas.");
    const cfg = S().config(), cat = S().catalogo(), tocados = new Set(), chaves = {};
    const existiam = new Set(S().registros().filter(R.ativo).map(r => r.chave));   // itens que já tinham dado antes desta planilha
    const resumo = { arquivo: leitura.arquivo, aba: leitura.aba, empresa: cfg.empresa.id, em: new Date().toISOString(), mapa, linhas: leitura.linhas.length,
      criados: 0, atualizados: 0, sem_alteracao: 0, em_branco: 0, ja_importados: 0, ignoradas: 0, quarentena: [] };
    const ler = (l, c) => (mapa[c] ? l[mapa[c]] : "") ?? "";
    for (const l of leitura.linhas) {
      const n = l.__linha, textoFonte = String(ler(l, "fonte")).trim();
      if (!String(ler(l, "unidade")).trim() && !textoFonte) { resumo.em_branco++; continue; }
      const apelido = cfg.apelidos_fontes?.[N.chaveTexto(textoFonte)];
      if (apelido === X.IGNORAR) { resumo.ignoradas++; continue; }
      const u = N.resolver(cfg.unidades, ler(l, "unidade")), f = apelido ? M.fonte(cat, apelido) : N.resolver(cat, textoFonte), periodo = N.lerPeriodo(ler(l, "periodo"));
      if (!u || !f || !periodo) {
        resumo.quarentena.push({ linha: n, motivo: !u ? `unidade “${ler(l, "unidade")}” não reconhecida` : !f ? `tipo “${textoFonte}” não reconhecido` : `mês “${ler(l, "periodo")}” não reconhecido` });
        continue;
      }
      const linha = mapa.id ? ler(l, "id") : n;
      if (jaVeio(leitura.arquivo, linha)) { resumo.ja_importados++; continue; }
      const numero = N.lerNumero(ler(l, "quantidade")).valor, gas = textoFonte.match(/R-?\d{2,3}[A-Z]?/i), chave = M.chave(cfg.empresa.id, u.id, f.id, periodo);
      const d = {
        unidade: u.id, fonte: f.id, periodo, valor_original: ler(l, "quantidade"), unidade_original: String(ler(l, "unidade_medida")).trim() || f.unidade_padrao,
        tipo_valor: numero === 0 ? "zero_confirmado" : "medido", observacao: String(ler(l, "observacao")).trim(),
        extras: f.exige_os && gas ? { gas: normalizarGas(gas[0]) } : {},
        evidencias: premissa && numero > 0 ? [{ nome: PREMISSA, nivel: "B", premissa: true }] : [],
        origem: { enviado_por: N.resolver(cfg.pessoas, ler(l, "enviado_por"))?.id || null, remetente: String(ler(l, "enviado_por")).trim(),
          canal: String(ler(l, "canal")).trim() || "Planilha", recebido_em: N.lerData(ler(l, "recebido_em")), arquivo: leitura.arquivo,
          linha, linha_excel: n, bruto: bruto(l, mapa) }
      };
      chaves[chave] = (chaves[chave] || 0) + 1;
      if (!existiam.has(chave)) { tocados.add(S().criar(d)); resumo.criados++; continue; }   // duas linhas do mesmo mês na mesma planilha: as duas entram (R02)
      const r = S().receber({ ...d, motivo: `Atualizado pela planilha ${leitura.arquivo}` });
      if (r.resultado === "ambiguo") { resumo.quarentena.push({ linha: n, motivo: "este mês já veio duas vezes: escolha o envio válido antes de atualizar" }); continue; }
      resumo[r.resultado === "sem_alteracao" ? "sem_alteracao" : "atualizados"]++;
      tocados.add(r.reg);
    }
    const av = S().reavaliar(), alertas = {};
    for (const reg of tocados) for (const a of reg.alertas) if (!a.explicado && a.sev !== "info") alertas[a.regra] = (alertas[a.regra] || 0) + 1;
    Object.assign(resumo, { combinacoes: Object.keys(chaves).length, duplicadas: Object.values(chaves).filter(q => q > 1).length, faltando: av.faltantes.length, alertas });
    S().registrarImportacao(resumo);
    return resumo;
  }

  E.servicos.importacao = { lerArquivo, lerPlanilha, importarLinhas, PREMISSA };
})(Ecorganiza);
