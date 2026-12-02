// Perfis e escopo (docs/mapa/00, decisão D14). O login do protótipo não é real, mas as permissões são aplicadas:
// cada tela e cada ação pergunta aqui se a pessoa pode ver ou mexer naquele dado.
(function (E) {
  const M = E.nucleo.matriz;
  const PAPEIS = {
    analista: "Analista ESG Now",
    gestor: "Gestor da empresa",
    responsavel: "Responsável pelo setor"
  };
  const DESCRICAO = {
    analista: "Importa planilhas, configura a empresa, decide os alertas e calcula o inventário.",
    gestor: "Vê e edita todos os dados da empresa e cuida das pessoas e acessos.",
    responsavel: "Vê, envia e corrige só os dados do seu setor."
  };
  // O que cada perfil pode fazer além de mexer nos dados do seu escopo.
  const ACOES = {
    criarEmpresa: ["analista"], importar: ["analista", "gestor"], estrutura: ["analista", "gestor"], pessoas: ["analista", "gestor"],
    inventario: ["analista", "gestor"], decidir: ["analista"], calcular: ["analista"], fatores: ["analista"]
  };
  const cobre = (valor, filtro) => filtro === "*" || filtro === valor || (Array.isArray(filtro) && filtro.includes(valor));

  // O escopo de uma pessoa são as responsabilidades dela (o que ela informa), em qualquer vigência.
  const escopo = (config, pessoaId) => config.responsabilidades.filter(r => r.pessoa === pessoaId && r.papel === "envia");

  // Pode ver e editar este item? Analista e gestor: tudo da empresa. Responsável: só o que informa, e só enquanto ativo.
  function alcanca(usuario, config, unidade, fonte) {
    if (!usuario || !config) return false;
    if (usuario.papel === "analista" || usuario.papel === "gestor") return true;
    const p = M.pessoa(config, usuario.pessoa);
    return Boolean(p && p.ativo !== false && escopo(config, p.id).some(r => cobre(unidade, r.unidade) && cobre(fonte, r.fonte)));
  }
  const pode = (usuario, acao) => Boolean(usuario && ACOES[acao]?.includes(usuario.papel));

  // "Taquara: todos os tipos" · "Todas as unidades: Refrigerante" (para a tela de pessoas e o cabeçalho).
  function resumo(config, catalogo, pessoaId) {
    const nomeU = u => u === "*" ? "Todas as unidades" : [].concat(u).map(id => M.unidade(config, id)?.nome || id).join(", ");
    const nomeF = f => f === "*" ? "todos os tipos" : [].concat(f).map(id => M.fonte(catalogo, id)?.curto || id).join(", ");
    return escopo(config, pessoaId).map(r => `${nomeU(r.unidade)}: ${nomeF(r.fonte)}`);
  }

  E.nucleo.acesso = { PAPEIS, DESCRICAO, alcanca, pode, escopo, resumo, cobre };
})(Ecorganiza);
