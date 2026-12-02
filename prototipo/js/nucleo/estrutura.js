// Estrutura da empresa a partir da planilha: o assistente de importação PROPÕE, a pessoa confirma.
// Lê colunas com nomes livres, acha unidades, tipos de dado, quem envia cada um (com vigência) e eventos
// citados nas observações. Nada aqui grava: só devolve propostas (roda no teste do Node).
(function (E) {
  const N = E.nucleo.normalizacao, M = E.nucleo.matriz;
  const IGNORAR = "__ignorar", NOVO = "__novo";

  // Campos que o Ecorganiza entende e os nomes de coluna que costumam trazê-los (sem acento, minúsculas).
  const CAMPOS = [
    { id: "unidade", rotulo: "Unidade (fábrica, filial)", obrigatorio: true, nomes: ["unidade", "filial", "fabrica", "planta", "local", "estabelecimento", "site"] },
    { id: "periodo", rotulo: "Mês de referência", obrigatorio: true, nomes: ["mes", "mes de referencia", "competencia", "periodo", "referencia", "mes/ano", "data"] },
    { id: "fonte", rotulo: "Tipo de dado", obrigatorio: true, nomes: ["fonte", "tipo", "tipo de dado", "item", "atividade", "insumo", "descricao", "combustivel", "categoria"] },
    { id: "quantidade", rotulo: "Quantidade", obrigatorio: true, nomes: ["quantidade", "valor", "consumo", "qtd", "qtde", "volume", "total"] },
    { id: "unidade_medida", rotulo: "Unidade de medida", obrigatorio: false, nomes: ["unidade de medida", "unid", "unid.", "un", "un.", "medida", "u.m."] },
    { id: "enviado_por", rotulo: "Quem enviou", obrigatorio: false, nomes: ["enviado por", "responsavel", "remetente", "informado por", "contato", "quem enviou"] },
    { id: "setor", rotulo: "Setor de quem enviou", obrigatorio: false, nomes: ["setor", "area", "departamento"] },
    { id: "canal", rotulo: "Canal", obrigatorio: false, nomes: ["canal", "meio", "origem"] },
    { id: "recebido_em", rotulo: "Recebido em", obrigatorio: false, nomes: ["recebido em", "data de recebimento", "recebimento", "data de envio", "enviado em"] },
    { id: "observacao", rotulo: "Observação", obrigatorio: false, nomes: ["observacao", "observacao do cliente", "obs", "obs.", "comentario", "nota"] },
    { id: "id", rotulo: "Número da linha", obrigatorio: false, nomes: ["id", "linha", "#", "codigo", "numero"] }
  ];
  const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Coluna → campo: nome igual (3), começa com o nome (2), contém o nome como palavra (1). Cada coluna serve um campo só.
  function sugerirMapeamento(cabecalhos) {
    const pares = [];
    cabecalhos.forEach((h, i) => {
      const k = N.chaveTexto(h);
      if (!k) return;
      for (const c of CAMPOS) {
        let nota = 0;
        for (const n of c.nomes) {
          if (k === n) nota = 3;
          else if (nota < 2 && (k.startsWith(n + " ") || k.startsWith(n + "("))) nota = 2;
          else if (nota < 1 && new RegExp(`(^|[^a-z])${escapar(n)}([^a-z]|$)`).test(k)) nota = 1;
        }
        if (nota) pares.push({ h, c: c.id, nota, i });
      }
    });
    pares.sort((a, b) => b.nota - a.nota || a.i - b.i);
    const mapa = {}, usadas = new Set();
    for (const p of pares) if (!(p.c in mapa) && !usadas.has(p.h)) { mapa[p.c] = p.h; usadas.add(p.h); }
    return mapa;
  }
  const faltamObrigatorios = mapa => CAMPOS.filter(c => c.obrigatorio && !mapa[c.id]);

  // Tipo de dado pelo texto: já mapeado antes, nome conhecido, ou a palavra-chave mais longa que aparece no texto.
  function sugerirTipo(texto, catalogo, apelidos = {}) {
    const k = N.chaveTexto(texto);
    if (apelidos[k]) return { id: apelidos[k], como: "mapeado antes" };
    const conhecido = N.resolver(catalogo, texto);
    if (conhecido) return { id: conhecido.id, como: "nome conhecido" };
    let melhor = null;
    for (const f of catalogo) for (const p of f.palavras || []) if (k.includes(p) && (!melhor || p.length > melhor.p.length)) melhor = { id: f.id, p };
    return melhor ? { id: melhor.id, como: `pela palavra “${melhor.p}”` } : { id: null, como: "não reconhecido" };
  }

  const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);
  function codigo(nome, usados) {
    const palavras = N.chaveTexto(nome).replace(/[^a-z0-9 ]/g, " ").split(" ").filter(p => p && !PARTICULAS.has(p));
    const base = (palavras.length > 1 ? palavras.slice(0, 3).map(p => p[0]).join("") : (palavras[0] || "un").slice(0, 3)).toUpperCase();
    let id = base, n = 2;
    while (usados.has(id)) id = base + n++;
    usados.add(id);
    return id;
  }
  const maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const entreParenteses = s => maiuscula(((String(s).match(/\(([^)]*)\)\s*$/) || [])[1] || "").trim());

  // Proposta de estrutura a partir das linhas e do mapa de colunas confirmado.
  function inferirEstrutura(linhas, mapa, catalogo, { arquivo = "", textos = [], apelidos = {} } = {}) {
    const ler = (l, c) => (mapa[c] ? l[mapa[c]] : "") ?? "";
    const dados = linhas.map(l => ({
      unidade: String(ler(l, "unidade")).trim(), fonte: String(ler(l, "fonte")).trim(), periodo: N.lerPeriodo(ler(l, "periodo")),
      pessoa: String(ler(l, "enviado_por")).trim(), setor: String(ler(l, "setor")).trim(),
      medida: String(ler(l, "unidade_medida")).trim(), observacao: String(ler(l, "observacao")).trim()
    })).filter(d => d.unidade && d.fonte && d.periodo);

    const citado = textos.map(t => String(t).match(/(?:cliente|empresa)\s*:\s*([^(,;\n]+)/i)).find(Boolean);
    const nomeEmpresa = (citado ? citado[1] : N.semParenteses(String(arquivo).replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "))).trim() || "Nova empresa";
    const anos = {};
    for (const d of dados) anos[d.periodo.slice(0, 4)] = (anos[d.periodo.slice(0, 4)] || 0) + 1;
    const ano = Object.entries(anos).sort((a, b) => b[1] - a[1])[0]?.[0] || String(new Date().getFullYear());

    const usados = new Set(), unidades = [...new Set(dados.map(d => d.unidade))].map(texto => {
      const nome = N.semParenteses(texto) || texto;
      return { texto, id: codigo(nome, usados), nome, tipo: entreParenteses(texto) || "Unidade",
        tipos: [...new Set(dados.filter(d => d.unidade === texto).map(d => d.fonte))], linhas: dados.filter(d => d.unidade === texto).length };
    });

    const tipos = [...new Set(dados.map(d => d.fonte))].map(texto => {
      const s = sugerirTipo(texto, catalogo, apelidos), ds = dados.filter(d => d.fonte === texto);
      const medidas = [...new Set(ds.map(d => d.medida).filter(Boolean))];
      return { texto, destino: s.id || NOVO, como: s.como, linhas: ds.length, medidas,
        novo: { nome: N.semParenteses(texto) || texto, unidade_padrao: medidas[0] || "un", escopo: 0 } };
    });

    // Quem enviou o quê: por pessoa, unidade e tipo, o primeiro e o último mês.
    const blocos = {};
    for (const d of dados) {
      if (!d.pessoa) continue;
      const b = (blocos[`${d.pessoa}|${d.unidade}|${d.fonte}`] ||= { pessoa: d.pessoa, unidade: d.unidade, fonte: d.fonte, de: d.periodo, ate: d.periodo });
      if (d.periodo < b.de) b.de = d.periodo;
      if (d.periodo > b.ate) b.ate = d.periodo;
    }
    const lista = Object.values(blocos);
    // Quem começou a enviar depois, no mesmo item, substituiu: o bloco anterior ganha "até".
    for (const b of lista) b.sucessor = lista.find(o => o !== b && o.unidade === b.unidade && o.fonte === b.fonte && o.de > b.ate) || null;

    const pessoas = [...new Set(lista.map(b => b.pessoa))].map(texto => {
      const meus = lista.filter(b => b.pessoa === texto), sucessor = meus.every(b => b.sucessor) ? meus[0].sucessor : null;
      return { texto, nome: N.semParenteses(texto) || texto, setor: entreParenteses(texto) || dados.find(d => d.pessoa === texto && d.setor)?.setor || "",
        papel: "responsavel", ativo: !sucessor,
        motivo: sucessor ? `${N.semParenteses(sucessor.pessoa)} assumiu ${N.semParenteses(sucessor.unidade)} a partir de ${N.nomeMes(sucessor.de)}` : "" };
    });

    // Responsabilidades: por pessoa e unidade; "todos os tipos" quando ela envia tudo o que a unidade tem.
    const porUnidade = [];
    for (const p of pessoas) for (const u of unidades) {
      const meus = lista.filter(b => b.pessoa === p.texto && b.unidade === u.texto);
      if (!meus.length) continue;
      const de = meus.map(b => b.de).sort()[0], substituido = meus.every(b => b.sucessor);
      const fontes = meus.map(b => b.fonte).sort();
      porUnidade.push({ pessoa: p.texto, unidade: u.texto, fonte: fontes.length === u.tipos.length ? "*" : fontes,
        de, ate: substituido ? meus.map(b => b.ate).sort().pop() : undefined });
    }
    // A mesma regra em todas as unidades vira "todas as unidades" (o caso de um setor como a manutenção).
    const responsabilidades = [];
    for (const r of porUnidade) {
      const iguais = porUnidade.filter(o => o.pessoa === r.pessoa && JSON.stringify(o.fonte) === JSON.stringify(r.fonte) && o.de === r.de && o.ate === r.ate);
      if (unidades.length > 1 && iguais.length === unidades.length) {
        if (!responsabilidades.some(x => x.pessoa === r.pessoa && x.unidade === "*" && JSON.stringify(x.fonte) === JSON.stringify(r.fonte))) responsabilidades.push({ ...r, unidade: "*" });
      } else responsabilidades.push(r);
    }

    // Eventos de calendário citados nas observações (ex.: "Férias coletivas até 19/01").
    const eventos = [];
    const ferias = dados.filter(d => /f[eé]rias coletivas/i.test(d.observacao));
    if (ferias.length) {
      const p = ferias[0].periodo, ate = ferias.map(d => d.observacao.match(/at[eé]\s*(\d{1,2})\/(\d{1,2})/i)).find(Boolean);
      const un = [...new Set(ferias.map(d => d.unidade))];
      eventos.push({ descricao: "Férias coletivas", de: `${p}-01`, ate: ate ? `${p.slice(0, 4)}-${ate[2].padStart(2, "0")}-${ate[1].padStart(2, "0")}` : M.fimDoMes(p),
        unidades: un.length === unidades.length ? "*" : un, aceito: true, citacao: ferias[0].observacao });
    }

    return { empresa: { nome: nomeEmpresa }, ano, prazo_envio_dia: 10, unidades, tipos, pessoas, responsabilidades, eventos,
      gestor: "", premissa: !mapa.evidencia, linhas: dados.length, descartadas: linhas.length - dados.length };
  }

  function tipoNovo(def, id) {
    const escopo = Number(def.escopo) || 0, un = String(def.unidade_padrao || "un").trim();
    return { id, nome: def.nome, curto: def.nome, categoria: escopo ? "Outras fontes" : "Indicador ambiental (fora do inventário de GEE)", escopo,
      unidade_padrao: un, conversoes: { [un]: 1 }, aliases: [], palavras: [], evidencia: "Comprovante do fornecedor ou registro interno",
      aceita_zero: true, desvio_max: 0.40, personalizado: true };
  }

  // Aplica a proposta (já revisada na tela) a uma configuração: nova (config = null) ou existente (mescla).
  function aplicar(proposta, config = null) {
    const cfg = config ? JSON.parse(JSON.stringify(config)) : {
      empresa: { id: N.slug(proposta.empresa.nome), nome: proposta.empresa.nome.trim(), setor: "" },
      inventario: { ano_base: Number(proposta.ano), periodo: [`${proposta.ano}-01`, `${proposta.ano}-12`], abordagem: "Controle operacional", prazo_envio_dia: Number(proposta.prazo_envio_dia) || 10 },
      unidades: [], nao_aplicaveis: [], ativos: [], pessoas: [], responsabilidades: [], eventos: [], tipos_extras: [], apelidos_fontes: {}, criada_em: new Date().toISOString()
    };
    const catalogo = [...E.dados.catalogo, ...cfg.tipos_extras];
    const idTipo = {};
    for (const t of proposta.tipos) {
      let id = t.destino;
      if (id === NOVO) {
        id = `extra_${N.slug(t.novo.nome)}`;
        if (!catalogo.some(f => f.id === id)) { const novo = tipoNovo(t.novo, id); cfg.tipos_extras.push(novo); catalogo.push(novo); }
      }
      idTipo[t.texto] = id;
      cfg.apelidos_fontes[N.chaveTexto(t.texto)] = id;
    }
    const usados = new Set(cfg.unidades.map(u => u.id)), idUnidade = {};
    for (const u of proposta.unidades) {
      let un = N.resolver(cfg.unidades, u.texto);
      if (!un) { un = { id: usados.has(u.id) ? codigo(u.nome, usados) : (usados.add(u.id), u.id), nome: u.nome.trim(), tipo: u.tipo, aliases: [u.texto], fontes: [] }; cfg.unidades.push(un); }
      else if (!un.aliases.includes(u.texto)) un.aliases.push(u.texto);
      for (const tx of u.tipos) { const f = idTipo[tx]; if (f && f !== IGNORAR && !un.fontes.includes(f)) un.fontes.push(f); }
      idUnidade[u.texto] = un.id;
    }
    const idPessoa = {};
    for (const p of proposta.pessoas) {
      let pe = N.resolver(cfg.pessoas, p.texto);
      if (!pe) {
        let id = N.slug(p.nome), n = 2;
        while (cfg.pessoas.some(x => x.id === id)) id = `${N.slug(p.nome)}-${n++}`;
        pe = { id, nome: p.nome.trim(), setor: p.setor, papel: p.papel, ativo: p.ativo, motivo: p.motivo, aliases: [p.texto] };
        cfg.pessoas.push(pe);
        for (const r of proposta.responsabilidades.filter(x => x.pessoa === p.texto)) {
          const fonte = r.fonte === "*" ? "*" : r.fonte.map(tx => idTipo[tx]).filter(f => f && f !== IGNORAR);
          if (fonte === "*" || fonte.length) cfg.responsabilidades.push({ pessoa: id, unidade: r.unidade === "*" ? "*" : idUnidade[r.unidade], fonte, papel: "envia", de: r.de, ...(r.ate ? { ate: r.ate } : {}) });
        }
      }
      idPessoa[p.texto] = pe.id;
    }
    // A mesma regra em todas as unidades vira "todas as unidades" (ex.: a manutenção cuida do refrigerante em todo lugar).
    const grupos = {};
    for (const r of cfg.responsabilidades) if (r.unidade !== "*") (grupos[[r.pessoa, JSON.stringify(r.fonte), r.de, r.ate].join("|")] ||= []).push(r);
    for (const g of Object.values(grupos)) if (cfg.unidades.length > 1 && new Set(g.map(r => r.unidade)).size === cfg.unidades.length) {
      cfg.responsabilidades = cfg.responsabilidades.filter(r => !g.includes(r));
      cfg.responsabilidades.push({ ...g[0], unidade: "*" });
    }
    const gestor = String(proposta.gestor || "").trim();
    if (gestor && !N.resolver(cfg.pessoas, gestor)) cfg.pessoas.push({ id: N.slug(gestor), nome: gestor, setor: "Direção", papel: "gestor", ativo: true, aliases: [] });
    for (const ev of proposta.eventos.filter(e => e.aceito))
      cfg.eventos.push({ descricao: ev.descricao, de: ev.de, ate: ev.ate, unidades: ev.unidades === "*" ? "*" : ev.unidades.map(t => idUnidade[t]) });
    return cfg;
  }

  E.nucleo.estrutura = { CAMPOS, IGNORAR, NOVO, sugerirMapeamento, faltamObrigatorios, sugerirTipo, inferirEstrutura, aplicar };
})(Ecorganiza);
