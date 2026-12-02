// Estado do protótipo em um lugar só (localStorage do navegador; memória no Node).
// Toda mudança passa por aqui: registra no histórico, reavalia as regras e salva. Nada é apagado.
(function (E) {
  const R = E.nucleo.regras, M = E.nucleo.matriz, N = E.nucleo.normalizacao;
  const CHAVE = "ecorganiza-v1", temLS = typeof localStorage !== "undefined", ANALISTA = "Analista ESG Now";
  const inicial = () => ({ empresaId: E.dados.empresas[0].empresa.id, perfil: "analista", empresasImportadas: [],
    registros: [], importacoes: [], calculos: [], seq: 0 });
  let estado = carregar(), hojeFixo = null, avaliacao = { porRegistro: {}, faltantes: [] };

  function carregar() {
    try { return (temLS && JSON.parse(localStorage.getItem(CHAVE))) || inicial(); } catch { return inicial(); }
  }
  const salvar = () => { if (temLS) localStorage.setItem(CHAVE, JSON.stringify(estado)); };
  const empresas = () => [...E.dados.empresas, ...estado.empresasImportadas];
  const config = () => empresas().find(c => c.empresa.id === estado.empresaId) || empresas()[0];
  const registros = () => estado.registros.filter(r => r.empresa === config().empresa.id);
  const hoje = () => hojeFixo || new Date().toLocaleDateString("sv-SE");   // AAAA-MM-DD no fuso local
  const ctx = () => ({ config: config(), catalogo: E.dados.catalogo, registros: registros(), hoje: hoje() });
  const anotar = (reg, acao, info = {}) => reg.historico.push({ em: new Date().toISOString(), por: "Sistema", acao, ...info });

  // Recalcula regras e situação de todos os registros da empresa atual; cada mudança de situação vai para o histórico.
  function reavaliar() {
    const c = ctx();
    avaliacao = R.avaliar(c);
    for (const reg of c.registros) {
      reg.alertas = avaliacao.porRegistro[reg.id] || [];
      const novo = R.status(reg, reg.alertas);
      if (novo === reg.status) continue;
      const abertos = reg.alertas.filter(a => R.aberto(a, reg)).map(a => a.regra).join(", ");
      anotar(reg, "situação", { de: reg.status || "recebido", para: novo, motivo: novo !== "aprovado" ? `Alertas abertos: ${abertos}`
        : Object.keys(reg.decisoes).length ? "Alertas decididos pelo analista" : "Aprovado por regra: nenhum alerta aberto" });
      reg.status = novo;
    }
    salvar();
    return avaliacao;
  }

  // ---- registros ----
  function valores(reg, d) {
    const f = M.fonte(E.dados.catalogo, reg.fonte), n = N.normalizar(f, d.valor_original, d.unidade_original);
    Object.assign(reg, { valor_original: d.valor_original, unidade_original: d.unidade_original, tipo_valor: d.tipo_valor || "medido",
      valor_normalizado: n.valor, unidade_normalizada: n.valor === null ? null : f.unidade_padrao, conversao: n.regra,
      observacao: d.observacao || "", origem: d.origem });
  }
  const deOnde = o => [o.canal, o.arquivo && `${o.arquivo}${o.linha ? ", linha " + o.linha : ""}`].filter(Boolean).join(" · ");

  function criar(d) {
    const cfg = config();
    const reg = { id: `REG-${String(++estado.seq).padStart(4, "0")}`, empresa: cfg.empresa.id, chave: M.chave(cfg.empresa.id, d.unidade, d.fonte, d.periodo),
      unidade: d.unidade, fonte: d.fonte, ativo: "-", periodo: d.periodo, versao: 1, versoes: [], status: null, decisoes: {}, aguardando: null,
      evidencias: d.evidencias || [], extras: d.extras || {}, historico: [], alertas: [] };
    valores(reg, d);
    anotar(reg, "recebido", { por: d.origem.remetente || "?", para: `${d.valor_original} ${d.unidade_original}`, motivo: deOnde(d.origem) });
    estado.registros.push(reg);
    return reg;
  }

  // Valor novo = versão nova. A anterior fica em `versoes`; decisões caem, porque eram sobre o valor antigo.
  function novaVersao(reg, d, motivo, por) {
    const { versao, valor_original, unidade_original, tipo_valor, origem, observacao } = reg;
    reg.versoes.push({ versao, valor_original, unidade_original, tipo_valor, origem, observacao });
    reg.versao++;
    valores(reg, d);
    reg.decisoes = {};
    reg.aguardando = null;
    reg.evidencias.push(...(d.evidencias || []));
    Object.assign(reg.extras, d.extras || {});
    anotar(reg, "nova versão", { por, de: `${valor_original} ${unidade_original}`, para: `${reg.valor_original} ${reg.unidade_original}`, motivo });
  }

  // Entrada estruturada (formulário ou modelo do Ecorganiza): atualiza o registro do item em vez de duplicar.
  // Quantidade em branco (d.valor_original undefined) = só complemento: comprovante, OS, equipamento...
  function receber(d) {
    const ch = M.chave(config().empresa.id, d.unidade, d.fonte, d.periodo);
    const existentes = registros().filter(r => r.chave === ch && R.ativo(r));
    if (existentes.length > 1) return { resultado: "ambiguo", chave: ch };
    const [reg] = existentes;
    if (!reg) return d.valor_original === undefined ? { resultado: "vazio", chave: ch } : { resultado: "criado", reg: criar(d) };
    const evid = (d.evidencias || []).filter(e => !reg.evidencias.some(x => x.nome === e.nome));
    const extras = Object.fromEntries(Object.entries(d.extras || {}).filter(([k, v]) => String(reg.extras[k] ?? "") !== String(v)));
    const mudou = d.valor_original !== undefined && (String(d.valor_original) !== String(reg.valor_original)
      || d.unidade_original !== reg.unidade_original || d.tipo_valor !== reg.tipo_valor);
    if (mudou) {
      novaVersao(reg, { ...d, evidencias: evid, extras }, d.motivo || "Correção enviada pelo cliente", d.origem.remetente);
      return { resultado: "atualizado", reg };
    }
    if (!evid.length && !Object.keys(extras).length) return { resultado: "sem_alteracao", reg };
    reg.evidencias.push(...evid);
    Object.assign(reg.extras, extras);
    reg.aguardando = null;
    anotar(reg, "complemento", { por: d.origem.remetente,
      motivo: [...evid.map(e => `Comprovante: ${e.nome}`), ...Object.entries(extras).map(([k, v]) => `${k}: ${v}`)].join(" · ") });
    return { resultado: "complementado", reg };
  }

  // Ações sobre um registro: cada uma anota o histórico e reavalia.
  const acao = fn => (...args) => { fn(...args); reavaliar(); };
  const acoes = {
    anexar: acao((reg, nome, nivel, por) => {
      reg.evidencias.push({ nome, nivel, em: hoje(), por });
      anotar(reg, "comprovante", { por, motivo: `${nome} (nível ${nivel})` });
    }),
    decidir: acao((reg, regra, motivo) => {
      reg.decisoes[regra] = { motivo, em: hoje(), por: ANALISTA };
      anotar(reg, "decisão", { por: ANALISTA, motivo: `${regra} ${R.NOME[regra]}: ${motivo}` });
    }),
    pedir: acao((reg, mensagem) => {
      reg.aguardando = { em: hoje(), mensagem };
      anotar(reg, "pedido ao cliente", { por: ANALISTA, motivo: mensagem });
    }),
    estimado: acao((reg, motivo) => {   // a "pasta do cliente" não tem a conta: tira o comprovante da premissa
      reg.evidencias = reg.evidencias.filter(e => !e.premissa);
      reg.tipo_valor = "estimado";
      anotar(reg, "classificado como estimado", { por: ANALISTA, motivo });
    }),
    corrigir: acao((reg, valor, unidade, motivo) => novaVersao(reg, { valor_original: valor, unidade_original: unidade, tipo_valor: reg.tipo_valor,
      observacao: reg.observacao, origem: { ...reg.origem, canal: "Correção do analista", remetente: ANALISTA, recebido_em: hoje(), arquivo: null, linha: null } }, motivo, ANALISTA)),
    rejeitar: acao((reg, motivo) => {
      anotar(reg, "situação", { por: ANALISTA, de: reg.status, para: "rejeitado", motivo });
      reg.status = "rejeitado";
    }),
    manter: acao(reg => {   // duplicidade: este fica, os outros são arquivados (não apagados)
      for (const outro of registros().filter(r => r.chave === reg.chave && r.id !== reg.id && R.ativo(r))) {
        anotar(outro, "situação", { por: ANALISTA, de: outro.status, para: "arquivado", motivo: `Duplicado de ${reg.id}` });
        outro.status = "arquivado";
      }
      anotar(reg, "decisão", { por: ANALISTA, motivo: "R02 Duplicidade: este registro é o válido" });
    })
  };

  // ---- empresa, perfil, histórico de importações e cálculos ----
  function importarConfiguracao(cfg) {
    const erros = [];
    if (!cfg?.empresa?.id || !cfg.empresa.nome) erros.push("falta empresa.id ou empresa.nome");
    if (!Array.isArray(cfg?.inventario?.periodo) || !cfg.inventario.prazo_envio_dia) erros.push("falta inventario.periodo ou inventario.prazo_envio_dia");
    for (const k of ["unidades", "pessoas", "responsabilidades"]) if (!Array.isArray(cfg?.[k])) erros.push(`falta a lista ${k}`);
    for (const u of cfg?.unidades || []) for (const f of u.fontes || []) if (!M.fonte(E.dados.catalogo, f)) erros.push(`fonte "${f}" não existe no catálogo`);
    if (E.dados.empresas.some(c => c.empresa.id === cfg?.empresa?.id)) erros.push(`a empresa "${cfg.empresa.id}" já existe no protótipo`);
    if (erros.length) throw new Error(`Configuração inválida: ${erros.join("; ")}.`);
    estado.empresasImportadas = estado.empresasImportadas.filter(c => c.empresa.id !== cfg.empresa.id).concat({ nao_aplicaveis: [], ativos: [], eventos: [], ...cfg });
    estado.empresaId = cfg.empresa.id;
    reavaliar();
  }
  function zerar() {
    const id = config().empresa.id;
    estado.registros = estado.registros.filter(r => r.empresa !== id);
    estado.importacoes = estado.importacoes.filter(i => i.empresa !== id);
    estado.calculos = estado.calculos.filter(c => c.empresa !== id);
    if (!estado.registros.length) estado.seq = 0;
    reavaliar();
  }

  E.servicos.estado = {
    config, empresas, registros, hoje, reavaliar, avaliacao: () => avaliacao, criar, receber, ...acoes,
    perfil: () => estado.perfil,
    trocarPerfil: p => { estado.perfil = p; salvar(); },
    trocarEmpresa: id => { estado.empresaId = id; reavaliar(); },
    importarConfiguracao, zerar,
    registrarImportacao: r => { estado.importacoes.push(r); salvar(); },
    importacoes: () => estado.importacoes.filter(i => i.empresa === config().empresa.id),
    salvarCalculo: c => { estado.calculos.push({ ...c, empresa: config().empresa.id }); salvar(); },
    ultimoCalculo: () => estado.calculos.filter(c => c.empresa === config().empresa.id).pop() || null,
    definirHoje: d => { hojeFixo = d; },   // testes
    reiniciar: () => { estado = inicial(); avaliacao = { porRegistro: {}, faltantes: [] }; }   // testes
  };
})(Ecorganiza);
