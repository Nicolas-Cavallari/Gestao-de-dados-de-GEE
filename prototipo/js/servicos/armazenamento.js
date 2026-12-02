// Estado do protótipo em um lugar só (localStorage do navegador; memória no Node).
// Começa vazio: as empresas nascem da importação de uma planilha. Toda mudança passa por aqui:
// confere a permissão do perfil, registra no histórico, reavalia as regras e salva. Nada é apagado.
(function (E) {
  const R = E.nucleo.regras, M = E.nucleo.matriz, N = E.nucleo.normalizacao, A = E.nucleo.acesso;
  const CHAVE = "ecorganiza-v2", temLS = typeof localStorage !== "undefined";
  const ANALISTA = { login: "analista", nome: "Analista ESG Now", papel: "analista", setor: "Consultoria ESG Now", ativo: true };
  const inicial = () => ({ sessao: null, empresaId: null, empresas: [], registros: [], importacoes: [], calculos: [], fatores: {}, seq: 0 });
  const vazia = () => ({ porRegistro: {}, faltantes: [] });
  let estado = carregar(), hojeFixo = null, avaliacao = vazia();

  function carregar() {
    try { return { ...inicial(), ...((temLS && JSON.parse(localStorage.getItem(CHAVE))) || {}) }; } catch { return inicial(); }
  }
  const salvar = () => { if (temLS) localStorage.setItem(CHAVE, JSON.stringify(estado)); };
  const hoje = () => hojeFixo || new Date().toLocaleDateString("sv-SE");   // AAAA-MM-DD no fuso local

  // ---- contas e sessão: login de demonstração, qualquer senha entra; as permissões valem de verdade ----
  const contas = () => [ANALISTA, ...estado.empresas.flatMap(c => c.pessoas.filter(p => p.login).map(p => ({
    login: p.login, nome: p.nome, papel: p.papel, setor: p.setor, ativo: p.ativo !== false, pessoa: p.id, empresaId: c.empresa.id, empresa: c.empresa.nome })))];
  const usuario = () => (estado.sessao && contas().find(c => c.login === estado.sessao.login)) || null;
  function entrar(login) {
    const c = contas().find(x => x.login === N.chaveTexto(login).replace(/\s+/g, ""));
    if (!c) throw new Error("Usuário não encontrado. Escolha uma das contas de demonstração.");
    if (!c.ativo) throw new Error(`A conta de ${c.nome} está desativada: a pessoa não responde mais pela empresa.`);
    estado.sessao = { login: c.login, desde: new Date().toISOString() };
    if (c.empresaId) estado.empresaId = c.empresaId;
    else if (!estado.empresas.some(x => x.empresa.id === estado.empresaId)) estado.empresaId = estado.empresas[0]?.empresa.id || null;
    reavaliar();
    return c;
  }
  const sair = () => { estado.sessao = null; salvar(); };
  function loginLivre(nome, empresaId, ocupados) {
    const base = N.slug(nome).replace(/-/g, ".");
    let login = ocupados.has(base) ? `${base}.${empresaId.split("-")[0]}` : base, n = 2;
    while (ocupados.has(login)) login = `${base}${n++}`;
    ocupados.add(login);
    return login;
  }
  const exigir = acao => { if (!A.pode(usuario(), acao)) throw new Error("Seu perfil não pode fazer isso."); };
  const exigirAlcance = (unidade, fonte) => {
    if (!A.alcanca(usuario(), config(), unidade, fonte)) throw new Error("Este dado é de outro setor: seu perfil não tem acesso a ele.");
  };
  const quem = () => usuario()?.nome || "Sistema";

  // ---- empresa atual ----
  const config = () => estado.empresas.find(c => c.empresa.id === estado.empresaId) || null;
  const catalogo = () => [...E.dados.catalogo, ...(config()?.tipos_extras || [])];
  function fatores() {
    const extras = (config()?.tipos_extras || []).filter(t => t.escopo).map(t => ({ id: `F-${t.id}`, fonte: t.id, periodo: "*", valor: null,
      unidade: `kgCO2e/${t.unidade_padrao}`, versao: "—", status: "pendente", origem: "Tipo criado na importação: preencher o fator" }));
    return [...E.dados.fatores, ...extras].map(f => ({ ...f, ...(estado.fatores[f.id] || {}), editado: Boolean(estado.fatores[f.id]) }));
  }
  const registros = () => config() ? estado.registros.filter(r => r.empresa === config().empresa.id) : [];
  const ctx = () => ({ config: config(), catalogo: catalogo(), registros: registros(), hoje: hoje() });
  const anotar = (reg, acao, info = {}) => reg.historico.push({ em: new Date().toISOString(), por: "Sistema", acao, ...info });

  // Recalcula regras e situação de todos os registros da empresa atual; cada mudança de situação vai para o histórico.
  function reavaliar() {
    if (!config()) { avaliacao = vazia(); salvar(); return avaliacao; }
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
    const f = M.fonte(catalogo(), reg.fonte), n = N.normalizar(f, d.valor_original, d.unidade_original);
    Object.assign(reg, { valor_original: d.valor_original, unidade_original: d.unidade_original, tipo_valor: d.tipo_valor || "medido",
      valor_normalizado: n.valor, unidade_normalizada: n.valor === null ? null : f.unidade_padrao, conversao: n.regra,
      observacao: d.observacao || "", origem: d.origem });
  }
  const deOnde = o => [o.canal, o.arquivo && `${o.arquivo}${o.linha ? ", linha " + (o.linha_excel || o.linha) : ""}`].filter(Boolean).join(", ");

  function criar(d) {
    const cfg = config();
    const reg = { id: `REG-${String(++estado.seq).padStart(4, "0")}`, empresa: cfg.empresa.id, chave: M.chave(cfg.empresa.id, d.unidade, d.fonte, d.periodo),
      unidade: d.unidade, fonte: d.fonte, ativo: "-", periodo: d.periodo, versao: 1, versoes: [], status: null, decisoes: {},
      evidencias: d.evidencias || [], extras: d.extras || {}, historico: [], alertas: [] };
    valores(reg, d);
    anotar(reg, "recebido", { por: d.origem.remetente || quem(), para: `${d.valor_original} ${d.unidade_original}`, motivo: deOnde(d.origem) });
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
    reg.evidencias.push(...(d.evidencias || []));
    Object.assign(reg.extras, d.extras || {});
    anotar(reg, "nova versão", { por, de: `${valor_original} ${unidade_original}`, para: `${reg.valor_original} ${reg.unidade_original}`, motivo });
  }

  // Entrada estruturada (formulário ou modelo do Ecorganiza): atualiza o registro do item em vez de duplicar.
  // Quantidade em branco (d.valor_original undefined) = só complemento: comprovante, OS, equipamento...
  function receber(d) {
    exigirAlcance(d.unidade, d.fonte);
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
      novaVersao(reg, { ...d, evidencias: evid, extras }, d.motivo || "Atualizado", d.origem.remetente || quem());
      return { resultado: "atualizado", reg };
    }
    if (!evid.length && !Object.keys(extras).length) return { resultado: "sem_alteracao", reg };
    reg.evidencias.push(...evid);
    Object.assign(reg.extras, extras);
    anotar(reg, "complemento", { por: d.origem.remetente || quem(),
      motivo: [...evid.map(e => `Comprovante: ${e.nome}`), ...Object.entries(extras).map(([k, v]) => `${k}: ${v}`)].join(", ") });
    return { resultado: "complementado", reg };
  }

  // Ações sobre um registro: cada uma confere o perfil, anota o histórico e reavalia.
  const acao = fn => (...args) => { fn(...args); reavaliar(); };
  const acoes = {
    anexar: acao((reg, nome, nivel) => {
      exigirAlcance(reg.unidade, reg.fonte);
      reg.evidencias.push({ nome, nivel, em: hoje(), por: quem() });
      anotar(reg, "comprovante", { por: quem(), motivo: `${nome} (nível ${nivel})` });
    }),
    corrigir: acao((reg, valor, unidade, motivo) => {
      exigirAlcance(reg.unidade, reg.fonte);
      const analista = usuario()?.papel === "analista";
      novaVersao(reg, { valor_original: valor, unidade_original: unidade, tipo_valor: reg.tipo_valor, observacao: reg.observacao,
        origem: { ...reg.origem, canal: analista ? "Correção do analista" : "Correção no Ecorganiza", remetente: quem(),
          enviado_por: analista ? reg.origem.enviado_por : usuario()?.pessoa || reg.origem.enviado_por, recebido_em: hoje(), arquivo: null, linha: null } },
        motivo, quem());
    }),
    decidir: acao((reg, regra, motivo) => {
      exigir("decidir");
      reg.decisoes[regra] = { motivo, em: hoje(), por: quem() };
      anotar(reg, "decisão", { por: quem(), motivo: `${regra} ${R.NOME[regra]}: ${motivo}` });
    }),
    // Aceitar como estimativa (a conta não existe mais): tira o comprovante presumido, marca evidência E
    // e registra a decisão sobre o desvio (R07) e a falta de comprovante (R09) com o mesmo motivo.
    estimado: acao((reg, motivo) => {
      exigir("decidir");
      reg.evidencias = reg.evidencias.filter(e => !e.premissa);
      reg.tipo_valor = "estimado";
      for (const regra of ["R07", "R09"]) reg.decisoes[regra] = { motivo, em: hoje(), por: quem() };
      anotar(reg, "aceito como estimativa", { por: quem(), motivo });
    }),
    manter: acao(reg => {   // duplicidade: este fica, os outros são arquivados (não apagados)
      exigir("decidir");
      for (const outro of registros().filter(r => r.chave === reg.chave && r.id !== reg.id && R.ativo(r))) {
        anotar(outro, "situação", { por: quem(), de: outro.status, para: "arquivado", motivo: `Duplicado de ${reg.id}` });
        outro.status = "arquivado";
      }
      anotar(reg, "decisão", { por: quem(), motivo: "R02 Duplicidade: este registro é o válido" });
    })
  };

  // Um item por unidade × tipo × mês esperado (e o que chegou sem estar previsto), com a situação de cada um:
  // ok (conferido), conferir (alerta aberto), duplicado, falta (venceu sem dado) ou futuro (ainda no prazo).
  function itens() {
    const cfg = config();
    if (!cfg) return [];
    const cat = catalogo(), porChave = {}, d = hoje();
    for (const r of registros().filter(R.ativo)) (porChave[r.chave] ||= []).push(r);
    const lista = M.itensEsperados(cfg), vistos = new Set(lista.map(i => i.chave));
    for (const [chave, [r]] of Object.entries(porChave))
      if (!vistos.has(chave)) lista.push({ chave, unidade: r.unidade, fonte: r.fonte, ativo: "-", periodo: r.periodo, previsto: false });
    const iu = id => cfg.unidades.findIndex(u => u.id === id), it = id => cat.findIndex(f => f.id === id);
    return lista.map(i => {
      const regs = porChave[i.chave] || [], reg = regs[0] || null;
      const st = regs.length > 1 ? "duplicado" : reg ? (reg.status === "aprovado" ? "ok" : "conferir") : M.prazo(cfg, i.periodo) < d ? "falta" : "futuro";
      return { ...i, regs, reg, st };
    }).sort((a, b) => iu(a.unidade) - iu(b.unidade) || it(a.fonte) - it(b.fonte) || a.periodo.localeCompare(b.periodo));
  }

  // ---- empresas ----
  function criarEmpresa(cfg) {
    exigir("criarEmpresa");
    const base = cfg.empresa.id || N.slug(cfg.empresa.nome);
    let id = base, n = 2;
    while (estado.empresas.some(c => c.empresa.id === id)) id = `${base}-${n++}`;
    cfg.empresa.id = id;
    const ocupados = new Set(contas().map(c => c.login));
    for (const p of cfg.pessoas) p.login = loginLivre(p.nome, id, ocupados);
    estado.empresas.push(cfg);
    estado.empresaId = id;
    reavaliar();
    return cfg;
  }
  // Mudança de estrutura (unidades, tipos por unidade, pessoas, acessos, eventos): fn recebe a configuração para editar.
  function alterarEmpresa(fn, permissao = "estrutura") {
    exigir(permissao);
    fn(config());
    const ocupados = new Set(contas().map(c => c.login));
    for (const p of config().pessoas) if (!p.login) p.login = loginLivre(p.nome, config().empresa.id, ocupados);
    reavaliar();
  }
  function excluirEmpresa() {
    exigir("criarEmpresa");
    const id = config()?.empresa.id;
    estado.empresas = estado.empresas.filter(c => c.empresa.id !== id);
    estado.registros = estado.registros.filter(r => r.empresa !== id);
    estado.importacoes = estado.importacoes.filter(i => i.empresa !== id);
    estado.calculos = estado.calculos.filter(c => c.empresa !== id);
    estado.empresaId = estado.empresas[0]?.empresa.id || null;
    if (!estado.registros.length) estado.seq = 0;
    reavaliar();
  }

  E.servicos.estado = {
    contas, usuario, entrar, sair, config, empresas: () => estado.empresas, catalogo, fatores, registros, hoje, reavaliar,
    avaliacao: () => avaliacao, itens, criar, receber, ...acoes, criarEmpresa, alterarEmpresa, excluirEmpresa,
    trocarEmpresa: id => { if (usuario()?.papel === "analista") { estado.empresaId = id; reavaliar(); } },
    editarFator: (id, dados) => { exigir("fatores"); estado.fatores[id] = { ...dados, editado_em: new Date().toISOString(), editado_por: quem() }; salvar(); },
    restaurarFator: id => { exigir("fatores"); delete estado.fatores[id]; salvar(); },
    registrarImportacao: r => { estado.importacoes.push(r); salvar(); },
    importacoes: () => estado.importacoes.filter(i => i.empresa === config()?.empresa.id),
    salvarCalculo: c => { exigir("calcular"); estado.calculos.push({ ...c, empresa: config().empresa.id }); salvar(); },
    ultimoCalculo: () => estado.calculos.filter(c => c.empresa === config()?.empresa.id).pop() || null,
    apagarTudo: () => { estado = inicial(); avaliacao = vazia(); salvar(); },   // "Recomeçar a demonstração"
    definirHoje: d => { hojeFixo = d; },                                       // testes
    reiniciar: () => { estado = inicial(); avaliacao = vazia(); }              // testes
  };
})(Ecorganiza);
