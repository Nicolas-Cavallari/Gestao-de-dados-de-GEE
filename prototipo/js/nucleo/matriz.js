// Matriz de dados esperados: gerada da configuração (unidades × fontes aplicáveis × meses), nunca cadastrada à mão.
// Também responde quem envia cada dado (com vigência), qual o prazo e se há evento de calendário no mês.
(function (E) {
  const doisDig = n => String(n).padStart(2, "0");

  function meses(de, ate) {
    const lista = [];
    let [a, m] = de.split("-").map(Number);
    const [a2, m2] = ate.split("-").map(Number);
    while (a < a2 || (a === a2 && m <= m2)) {
      lista.push(`${a}-${doisDig(m)}`);
      if (++m > 12) { m = 1; a++; }
    }
    return lista;
  }
  const mesSeguinte = p => { const [a, m] = p.split("-").map(Number); return m === 12 ? `${a + 1}-01` : `${a}-${doisDig(m + 1)}`; };
  const fimDoMes = p => { const [a, m] = p.split("-").map(Number); return `${p}-${doisDig(new Date(Date.UTC(a, m, 0)).getUTCDate())}`; };

  // Chave do item: inventário + unidade + fonte + ativo/medidor + mês (docs 01 §3). No protótipo o ativo é sempre "-".
  const chave = (empresa, unidade, fonte, periodo, ativo = "-") => [empresa, unidade, fonte, ativo, periodo].join("|");
  function partes(ch) {
    const [empresa, unidade, fonte, ativo, periodo] = String(ch).split("|");
    return { empresa, unidade, fonte, ativo, periodo };
  }
  const fonte = (catalogo, id) => catalogo.find(f => f.id === id);
  const unidade = (config, id) => config.unidades.find(u => u.id === id);
  const pessoa = (config, id) => config.pessoas.find(p => p.id === id) || null;

  function itensEsperados(config, de = config.inventario.periodo[0], ate = config.inventario.periodo[1]) {
    const itens = [];
    for (const u of config.unidades)
      for (const f of u.fontes)
        for (const p of meses(de, ate)) itens.push({ chave: chave(config.empresa.id, u.id, f, p), unidade: u.id, fonte: f, ativo: "-", periodo: p });
    return itens;
  }

  // Prazo de envio: dia `prazo_envio_dia` do mês seguinte ao de referência (decisão D3).
  const prazo = (config, periodo) => `${mesSeguinte(periodo)}-${doisDig(config.inventario.prazo_envio_dia)}`;
  // Último mês com prazo vencido: o padrão do período do portão e dos indicadores.
  const ultimoMesVencido = (config, hoje) => meses(...config.inventario.periodo).filter(p => prazo(config, p) < hoje).pop() || null;

  const cobre = (valor, filtro) => filtro === "*" || filtro === valor || (Array.isArray(filtro) && filtro.includes(valor));
  const vigente = (periodo, r) => (!r.de || periodo >= r.de) && (!r.ate || periodo <= r.ate);
  const quemEnvia = (config, u, f) => config.responsabilidades.filter(r => r.papel === "envia" && cobre(u, r.unidade) && cobre(f, r.fonte));

  // Para quem cobrar: o responsável do período, se ainda está ativo; senão, quem responde hoje pela unidade.
  function responsavel(config, u, f, periodo) {
    const ativa = r => pessoa(config, r.pessoa)?.ativo !== false;
    const rs = quemEnvia(config, u, f);
    const r = rs.find(x => vigente(periodo, x) && ativa(x)) || rs.find(x => !x.ate && ativa(x));
    return r ? pessoa(config, r.pessoa) : null;
  }
  // R10: pode enviar quem responde pelo período ou quem responde hoje pela unidade (correção de mês antigo).
  const podeEnviar = (config, pessoaId, u, f, periodo) =>
    quemEnvia(config, u, f).some(r => r.pessoa === pessoaId && (vigente(periodo, r) || !r.ate));

  // Evento de calendário (férias coletivas, parada) que explica o mês: sai da referência da R07 e justifica o desvio.
  const eventoDoMes = (config, u, periodo) =>
    (config.eventos || []).find(ev => cobre(u, ev.unidades) && ev.de <= fimDoMes(periodo) && ev.ate >= `${periodo}-01`) || null;

  E.nucleo.matriz = { meses, mesSeguinte, fimDoMes, chave, partes, fonte, unidade, pessoa, itensEsperados, prazo, ultimoMesVencido,
    responsavel, podeEnviar, eventoDoMes };
})(Ecorganiza);
