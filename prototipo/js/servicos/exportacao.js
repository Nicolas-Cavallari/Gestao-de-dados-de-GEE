// Exportação: a planilha padronizada que vai para a plataforma da ESG Now (docs/mapa/01 §5.3).
// "Dados padronizados": só o que está conferido, um item por linha e o cabeçalho na linha 1, pronta para importar.
// "Resumo por mês": o mesmo conteúdo em quadro, para ler. "Pendências": o que ainda falta, se houver.
// "Emissões": o cálculo, quando ele está em dia. Cada perfil só exporta o que pode ver.
(function (E) {
  const M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, A = E.nucleo.acesso, S = () => E.servicos.estado;
  const VALOR = { medido: "Medido", estimado: "Estimado", zero_confirmado: "Zero confirmado" };
  const SITUACAO = { falta: "Faltando", conferir: "Para conferir", duplicado: "Veio duas vezes" };
  const FATOR = { oficial: "Oficial", demonstrativo: "Demonstrativo", fora_do_inventario: "Fora do total (fora de Quioto)" };
  const PENDENTE = new Set(["falta", "conferir", "duplicado"]);
  const dataBR = iso => iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "";
  const escopo = f => f.escopo ? `Escopo ${f.escopo}` : "Fora do inventário";
  const visivel = it => A.alcanca(S().usuario(), S().config(), it.unidade, it.fonte);
  const numero = v => typeof v === "number" ? N.fmt(v) : String(v ?? "");

  const comprovante = r => r.evidencias.map(e => e.premissa ? "Na pasta do cliente (premissa)" : e.nome).join("; ");
  const origem = r => r.origem.arquivo ? `${r.origem.arquivo}, linha ${r.origem.linha_excel || r.origem.linha}`
    : `Ecorganiza, ${r.origem.remetente || "—"}, ${dataBR(r.origem.recebido_em)}`;
  function observacao(r) {
    const partes = [];
    if (r.conversao) partes.push(`Chegou como ${numero(r.valor_original)} ${r.unidade_original}`);
    for (const d of Object.values(r.decisoes)) partes.push(d.motivo);
    if (r.observacao) partes.push(r.observacao);
    return partes.join(". ");
  }
  // O que falta resolver, em uma frase: a mesma que o painel de revisão mostra.
  function oQueFazer(it) {
    if (it.st === "falta") return "Não veio na planilha: preencher o valor.";
    if (it.st === "duplicado") return `Veio ${it.regs.length} vezes: escolher qual envio vale.`;
    return it.reg.alertas.filter(a => R.aberto(a, it.reg)).map(a => `${R.NOME[a.regra]}: ${a.msg}`).join(" ");
  }

  function resumo(cfg, cat, itens, hoje) {
    const meses = M.meses(...cfg.inventario.periodo);
    const colunas = [{ titulo: "Tipo de dado", largura: 30 }, { titulo: "Unidade", largura: 9 },
      ...meses.map(p => ({ titulo: N.MESES[+p.slice(5) - 1], largura: 10, formato: "numero" })), { titulo: "Total", largura: 13, formato: "numero" }];
    const linhas = [{ tipo: "titulo", valores: [cfg.empresa.nome] },
      { tipo: "subtitulo", valores: [`Inventário de emissões ${cfg.inventario.ano_base}. Dados padronizados pelo Ecorganiza em ${hoje}.`] }, { tipo: "vazia" }];
    for (const u of cfg.unidades) {
      const tipos = [...new Set(itens.filter(i => i.unidade === u.id).map(i => i.fonte))];
      if (!tipos.length) continue;
      linhas.push({ tipo: "grupo", valores: [u.tipo && u.tipo !== "Unidade" ? `${u.nome} (${u.tipo})` : u.nome] },
        { tipo: "cabecalho", valores: colunas.map(c => c.titulo) });
      for (const fonte of tipos) {
        const f = M.fonte(cat, fonte);
        let total = 0;
        const celulas = meses.map(p => {
          const i = itens.find(x => x.unidade === u.id && x.fonte === fonte && x.periodo === p);
          if (!i || i.st === "futuro") return "";
          if (i.st === "falta") return { v: "falta", fundo: "falta" };
          const v = i.reg.valor_normalizado;
          if (typeof v === "number") total += v;
          return i.st === "ok" ? v : { v: v ?? String(i.reg.valor_original), fundo: "alerta" };
        });
        linhas.push({ tipo: "dado", valores: [f.curto, f.unidade_padrao, ...celulas, total] });
      }
      linhas.push({ tipo: "vazia" });
    }
    linhas.push({ tipo: "nota", valores: ["Amarelo: ainda em conferência no Ecorganiza. Vermelho: não chegou. O total soma os meses com valor."] });
    return { nome: "Resumo por mês", colunas, linhas, congelar: false };
  }

  function pendencias(cfg, cat, itens) {
    const colunas = [{ titulo: "Unidade", largura: 18 }, { titulo: "Tipo de dado", largura: 30 }, { titulo: "Mês", largura: 11, formato: "mes" },
      { titulo: "Situação", largura: 16 }, { titulo: "O que fazer", largura: 64, quebra: true }, { titulo: "Quem envia", largura: 20 },
      { titulo: "Onde está na planilha", largura: 34 }];
    const quem = it => M.responsavel(cfg, it.unidade, it.fonte, it.periodo)?.nome || "";
    return { nome: "Pendências", cor: "texto_falta", filtro: true, colunas, linhas: [{ tipo: "cabecalho", valores: colunas.map(c => c.titulo) },
      ...itens.map(it => ({ tipo: "dado", fundo: it.st === "falta" ? "falta" : "alerta", valores: [M.unidade(cfg, it.unidade).nome, M.fonte(cat, it.fonte).nome,
        it.periodo, SITUACAO[it.st], oQueFazer(it), quem(it), it.reg ? origem(it.reg) : "Não veio"] }))] };
  }

  function emissoes(calc, cfg, cat) {
    const r = calc.resultado;
    const colunas = [{ titulo: "Unidade", largura: 18 }, { titulo: "Tipo de dado", largura: 30 }, { titulo: "Mês", largura: 11, formato: "mes" },
      { titulo: "Escopo", largura: 10 }, { titulo: "Atividade", largura: 14, formato: "numero" }, { titulo: "Unidade", largura: 9 },
      { titulo: "Fator", largura: 12, formato: "numero" }, { titulo: "Unidade do fator", largura: 18 }, { titulo: "Fator é", largura: 22 },
      { titulo: "tCO₂e", largura: 12, formato: "numero" }];
    const vazio = Array(colunas.length - 2).fill("");
    return { nome: "Emissões", cor: "acao", filtro: true, congelar: false, colunas, linhas: [
      { tipo: "titulo", valores: [`Emissões do inventário${r.demonstrativo ? " (demonstrativo)" : ""}`] },
      { tipo: "subtitulo", valores: [`De ${N.nomeMes(calc.de)} a ${N.nomeMes(calc.ate)}, calculado em ${dataBR(calc.em)}.${r.demonstrativo ? " Fatores de referência, não os oficiais do ano." : ""}`] },
      { tipo: "vazia" },
      ...Object.entries(r.porEscopo).map(([e, t]) => ({ tipo: "dado", valores: [`Escopo ${e}`, ...vazio, Number(t.toFixed(3))] })),
      { tipo: "total", valores: ["Total", ...vazio, Number(r.total.toFixed(3))] },
      { tipo: "vazia" },
      { tipo: "cabecalho", valores: colunas.map(c => c.titulo) },
      ...r.linhas.map(l => ({ tipo: "dado", valores: [M.unidade(cfg, l.unidade).nome, M.fonte(cat, l.fonte).nome, l.periodo, `Escopo ${l.escopo}`,
        l.atividade, l.unidade_atividade, l.fator_valor, l.fator_unidade, FATOR[l.fator_status] || l.fator_status, Number(l.tco2e.toFixed(4))] }))] };
  }

  // A pasta de trabalho inteira, como abas (o serviço de planilha transforma em .xlsx; a tela Exportar mostra a prévia).
  function pastaDeTrabalho({ calculo = null } = {}) {
    const cfg = S().config(), cat = S().catalogo(), itens = S().itens().filter(visivel), hoje = dataBR(S().hoje());
    const ok = itens.filter(i => i.st === "ok"), pend = itens.filter(i => PENDENTE.has(i.st)), comGas = ok.some(i => i.reg.extras?.gas);
    const colunas = [{ titulo: "Unidade", largura: 18 }, { titulo: "Escopo", largura: 11 }, { titulo: "Categoria", largura: 24 },
      { titulo: "Tipo de dado", largura: 32 }, ...(comGas ? [{ titulo: "Gás", largura: 9 }] : []), { titulo: "Mês", largura: 11, formato: "mes" },
      { titulo: "Quantidade", largura: 14, formato: "numero" }, { titulo: "Unidade de medida", largura: 12 }, { titulo: "Valor", largura: 16 },
      { titulo: "Comprovante", largura: 30 }, { titulo: "Origem", largura: 34 }, { titulo: "Observação", largura: 50 }];
    const dados = ok.map(({ reg: r, fonte, unidade, periodo }) => { const f = M.fonte(cat, fonte); return { tipo: "dado", valores: [
      M.unidade(cfg, unidade).nome, escopo(f), f.categoria, f.nome, ...(comGas ? [r.extras?.gas || ""] : []), periodo,
      r.valor_normalizado, r.unidade_normalizada, VALOR[r.tipo_valor], comprovante(r), origem(r), observacao(r)] }; });
    const abas = [{ nome: "Dados padronizados", cor: "acao", filtro: true, colunas, linhas: [{ tipo: "cabecalho", valores: colunas.map(c => c.titulo) }, ...dados] },
      resumo(cfg, cat, itens, hoje)];
    if (pend.length) abas.push(pendencias(cfg, cat, pend));
    if (calculo) abas.push(emissoes(calculo, cfg, cat));
    return abas;
  }

  const nomeArquivo = () => `${S().config().empresa.id}_dados_padronizados_${S().config().inventario.ano_base}.xlsx`;
  const baixar = opcoes => E.servicos.planilha.baixar(pastaDeTrabalho(opcoes), nomeArquivo());

  E.servicos.exportacao = { pastaDeTrabalho, baixar, nomeArquivo, oQueFazer, VALOR };
})(Ecorganiza);
