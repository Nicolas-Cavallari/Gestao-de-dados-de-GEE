// Importar planilha: um assistente em quatro passos. O Ecorganiza propõe (colunas, unidades, tipos, pessoas, eventos)
// e a pessoa confirma antes de gravar. Sem empresa ainda, a planilha cria a empresa; com empresa, só o que é novo pede revisão.
(function (E) {
  const C = E.telas.comum, S = E.servicos.estado, M = E.nucleo.matriz, N = E.nucleo.normalizacao, R = E.nucleo.regras, ES = E.nucleo.estrutura, I = E.servicos.importacao;
  const PASSOS = ["Arquivo", "Colunas", "Estrutura", "Importação"];
  const ETAPA = { arquivo: 0, colunas: 1, estrutura: 2, pronto: 3 };
  const ESCOPOS = [["0", "Fora do inventário"], ["1", "Escopo 1"], ["2", "Escopo 2"], ["3", "Escopo 3"]];
  let r = null;   // o rascunho do assistente: { etapa, leitura, mapa, proposta, destino, resumo, erro }

  const passosHTML = etapa => `<ol class="passos">${PASSOS.map((p, i) => `<li class="${i < ETAPA[etapa] ? "feito" : i === ETAPA[etapa] ? "atual" : ""}"${i === ETAPA[etapa] ? ' aria-current="step"' : ""}><span>${i + 1}</span>${p}</li>`).join("")}</ol>`;
  const exemplos = (linhas, coluna) => [...new Set(linhas.map(l => l[coluna]).filter(v => String(v).trim() !== ""))].slice(0, 3).map(v => C.esc(v)).join(", ");
  function definir(obj, caminho, valor) {
    const partes = caminho.split(".");
    const alvo = partes.slice(0, -1).reduce((o, k) => o[k], obj);
    alvo[partes.at(-1)] = valor;
  }

  async function abrir(arquivo) {
    try {
      const leitura = await I.lerArquivo(arquivo), u = S.usuario();
      if (leitura.modelo) {
        if (!S.config()) throw new Error("Este arquivo é um modelo do Ecorganiza. Para criar a empresa, importe antes a planilha de dados que o cliente mandou.");
        r = { etapa: "pronto", resumo: I.importarModelo(leitura) };
      } else {
        if (!C.pode("importar")) throw new Error("Seu perfil importa só o modelo de coleta ou a planilha de pendências. Para outros arquivos, fale com a ESG Now.");
        r = { etapa: "colunas", leitura, mapa: { ...leitura.mapa } };
      }
    } catch (erro) { r = { etapa: "arquivo", erro: erro.message }; }
    E.app.atualizar();
  }

  function arquivoHTML() {
    const imps = S.importacoes(), u = S.usuario();
    return `<label class="soltar" data-soltar>
        <input type="file" accept=".xlsx,.xls,.csv" class="sr" data-acao="arquivo">
        ${C.marca(40)}
        <strong>Arraste a planilha aqui ou clique para escolher</strong>
        <span>${C.pode("importar") ? "Excel ou CSV, com qualquer nome de coluna. Também serve o modelo de coleta ou a planilha de pendências do Ecorganiza." : "O modelo de coleta ou a planilha de pendências que você recebeu, já preenchidos."}</span>
      </label>
      ${r?.erro ? `<p class="erro-campo" role="alert">${C.esc(r.erro)}</p>` : ""}
      ${C.pode("importar") ? `<p class="nota">Para a demonstração: <span class="mono">demo/kit_dados_recebidos.xlsx</span> (Vale Sul), <span class="mono">demo/outra_empresa_exemplo.xlsx</span> (outro layout e outros tipos) e, depois, <span class="mono">demo/correcoes_demo.xlsx</span> (respostas simuladas do cliente).</p>` : ""}
      ${imps.length ? `<section class="painel"><h2>Importações anteriores</h2><div class="rolagem"><table class="tabela">
        <thead><tr><th scope="col">Quando</th><th scope="col">Arquivo</th><th scope="col" class="num">Linhas</th><th scope="col" class="num">Criados</th><th scope="col" class="num">Atualizados</th><th scope="col" class="num">Quarentena</th></tr></thead>
        <tbody>${imps.slice().reverse().map(i => `<tr><td>${C.dataHora(i.em)}</td><td>${C.esc(i.arquivo)}</td><td class="num">${i.linhas}</td><td class="num">${i.criados}</td><td class="num">${i.atualizados + i.complementados}</td><td class="num">${i.quarentena.length}</td></tr>`).join("")}</tbody>
      </table></div></section>` : ""}`;
  }

  function colunasHTML() {
    const { leitura, mapa } = r, faltam = ES.faltamObrigatorios(mapa);
    return `<section class="painel">
      <div class="painel-topo"><h2>Que coluna traz cada informação?</h2><p class="nota">Aba <strong>${C.esc(leitura.aba)}</strong>, ${leitura.linhas.length} linhas${leitura.abas.length > 1 ? `, de ${leitura.abas.length} abas` : ""}. Já propusemos pelo nome das colunas; ajuste se precisar.</p></div>
      <div class="rolagem"><table class="tabela tabela-form">
        <thead><tr><th scope="col">Informação</th><th scope="col">Coluna da planilha</th><th scope="col">Exemplos desta planilha</th></tr></thead>
        <tbody>${ES.CAMPOS.map(c => `<tr><th scope="row">${c.rotulo}${c.obrigatorio ? ` <span class="obrig">obrigatória</span>` : ""}</th>
          <td><select data-mapa="${c.id}" aria-label="Coluna para ${c.rotulo}">${C.opcoes([["", c.obrigatorio ? "Escolha a coluna" : "Não tem"], ...leitura.cabecalhos.map(h => [h, h])], mapa[c.id] || "")}</select></td>
          <td class="exemplos">${mapa[c.id] ? exemplos(leitura.linhas, mapa[c.id]) : ""}</td></tr>`).join("")}</tbody>
      </table></div>
      ${faltam.length ? `<p class="erro-campo" role="alert">Falta escolher: ${faltam.map(c => c.rotulo.toLowerCase()).join(", ")}.</p>` : ""}
      <div class="form-acoes"><button class="btn" data-clique="voltar">Escolher outro arquivo</button><button class="btn btn-primario" data-clique="estrutura"${faltam.length ? " disabled" : ""}>Continuar</button></div>
    </section>`;
  }

  function tiposHTML(tipos, existentes) {
    const cat = S.catalogo(), grupos = {};
    for (const f of cat) (grupos[f.escopo ? `Escopo ${f.escopo}` : "Fora do inventário"] ||= []).push(f);
    const opcoesTipo = sel => Object.entries(grupos).map(([g, fs]) => `<optgroup label="${g}">${C.opcoes(fs.map(f => [f.id, f.nome]), sel)}</optgroup>`).join("")
      + `<optgroup label="Outros">${C.opcoes([[ES.NOVO, "Criar tipo novo"], [ES.IGNORAR, "Ignorar estas linhas"]], sel)}</optgroup>`;
    return `<div class="rolagem"><table class="tabela tabela-form">
      <thead><tr><th scope="col">Na planilha</th><th scope="col">Vira</th><th scope="col">Como reconhecemos</th><th scope="col" class="num">Linhas</th></tr></thead>
      <tbody>${tipos.map(t => { const i = r.proposta.tipos.indexOf(t); return `<tr class="${t.destino === ES.NOVO ? "revisar" : ""}">
        <th scope="row">${C.esc(t.texto)}${t.medidas.length ? `<span class="nota"> em ${C.esc(t.medidas.join(", "))}</span>` : ""}</th>
        <td><select data-p="tipos.${i}.destino" data-recarrega aria-label="Tipo para ${C.esc(t.texto)}">${opcoesTipo(t.destino)}</select>
          ${t.destino === ES.NOVO ? `<div class="novo-tipo">
            <label class="campo">Nome<input data-p="tipos.${i}.novo.nome" value="${C.esc(t.novo.nome)}" autocomplete="off"></label>
            <label class="campo">Unidade padrão<input data-p="tipos.${i}.novo.unidade_padrao" value="${C.esc(t.novo.unidade_padrao)}" autocomplete="off" spellcheck="false"></label>
            <label class="campo">Classificação<select data-p="tipos.${i}.novo.escopo">${C.opcoes(ESCOPOS, String(t.novo.escopo))}</select></label></div>` : ""}</td>
        <td class="nota">${t.destino === ES.NOVO ? "Não reconhecido: revise" : C.esc(t.como)}</td><td class="num">${t.linhas}</td></tr>`; }).join("")}</tbody>
    </table></div>${existentes ? `<p class="nota">Já conhecidos desta empresa: ${C.esc(existentes)}.</p>` : ""}`;
  }

  function estruturaHTML() {
    const cfg = S.config(), p = r.proposta, nova = r.destino === "nova", cat = S.catalogo(), atuais = S.empresas();
    const conhecido = t => cfg && !nova && (cfg.apelidos_fontes?.[N.chaveTexto(t.texto)] || N.resolver(cat, t.texto));
    const tiposRevisar = p.tipos.filter(t => !conhecido(t)), tiposConhecidos = p.tipos.filter(conhecido).map(t => t.texto).join(", ");
    const unidades = nova ? p.unidades : p.unidades.filter(u => !N.resolver(cfg.unidades, u.texto));
    const pessoas = nova ? p.pessoas : p.pessoas.filter(x => !N.resolver(cfg.pessoas, x.texto));
    const acessos = texto => p.responsabilidades.filter(x => x.pessoa === texto).map(x => `${x.unidade === "*" ? "Todas as unidades" : N.semParenteses(x.unidade)}: ${x.fonte === "*" ? "todos os tipos" : x.fonte.join(", ")}${x.ate ? ` (até ${N.nomeMes(x.ate)})` : ""}`).join("; ");
    return `
      ${C.pode("criarEmpresa") && atuais.length ? `<section class="painel"><h2>Para onde vão estes dados?</h2><div class="opcoes-radio">
        <label><input type="radio" name="destino" value="nova"${nova ? " checked" : ""}> Criar a empresa <strong>${C.esc(p.empresa.nome)}</strong></label>
        <label><input type="radio" name="destino" value="atual"${nova ? "" : " checked"}> Juntar a <strong>${C.esc(cfg.empresa.nome)}</strong></label></div></section>` : ""}
      ${nova ? `<section class="painel"><h2>Empresa</h2><div class="campos-linha">
        <label class="campo campo-largo">Nome<input data-p="empresa.nome" value="${C.esc(p.empresa.nome)}" autocomplete="organization"></label>
        <label class="campo">Ano-base<input data-p="ano" type="number" value="${C.esc(p.ano)}" inputmode="numeric"></label>
        <label class="campo">Prazo de envio (dia do mês seguinte)<input data-p="prazo_envio_dia" type="number" min="1" max="28" value="${p.prazo_envio_dia}" inputmode="numeric"></label>
        <label class="campo campo-largo">Gestor do cliente (opcional)<input data-p="gestor" value="${C.esc(p.gestor)}" placeholder="ex.: Roberto, diretor industrial…" autocomplete="off"></label></div>
        <p class="nota">O gestor vê e edita todos os dados da empresa e cuida das pessoas e acessos.</p></section>` : ""}
      ${unidades.length ? `<section class="painel"><h2>${nova ? "Unidades encontradas" : "Unidades novas"}</h2><div class="rolagem"><table class="tabela tabela-form">
        <thead><tr><th scope="col">Na planilha</th><th scope="col">Nome</th><th scope="col">Tipo</th><th scope="col" class="num">Linhas</th></tr></thead>
        <tbody>${unidades.map(u => { const i = p.unidades.indexOf(u); return `<tr><th scope="row">${C.esc(u.texto)}</th>
          <td><input data-p="unidades.${i}.nome" value="${C.esc(u.nome)}" aria-label="Nome da unidade" autocomplete="off"></td>
          <td><input data-p="unidades.${i}.tipo" value="${C.esc(u.tipo)}" aria-label="Tipo da unidade" autocomplete="off"></td><td class="num">${u.linhas}</td></tr>`; }).join("")}</tbody></table></div></section>` : ""}
      <section class="painel"><h2>${nova ? "Tipos de dado" : "Tipos de dado novos"}</h2>
        ${tiposRevisar.length ? tiposHTML(tiposRevisar, tiposConhecidos) : `<p class="nota">Todos já conhecidos: ${C.esc(tiposConhecidos)}.</p>`}</section>
      ${pessoas.length ? `<section class="painel"><h2>${nova ? "Pessoas e o que cada uma envia" : "Pessoas novas"}</h2>
        <p class="nota">Cada pessoa vira uma conta. Ela vê e edita só o que enviou na planilha; dá para mudar depois em Pessoas e acessos.</p>
        <div class="rolagem"><table class="tabela tabela-form">
        <thead><tr><th scope="col">Na planilha</th><th scope="col">Setor</th><th scope="col">Acesso proposto</th><th scope="col">Ativa</th></tr></thead>
        <tbody>${pessoas.map(x => { const i = p.pessoas.indexOf(x); return `<tr><th scope="row">${C.esc(x.nome)}</th>
          <td><input data-p="pessoas.${i}.setor" value="${C.esc(x.setor)}" aria-label="Setor de ${C.esc(x.nome)}" autocomplete="off"></td>
          <td class="nota">${C.esc(acessos(x.texto))}</td>
          <td><label class="interruptor"><input type="checkbox" data-p="pessoas.${i}.ativo"${x.ativo ? " checked" : ""}> ${x.ativo ? "Ativa" : C.esc(x.motivo || "Inativa")}</label></td></tr>`; }).join("")}</tbody>
        </table></div></section>` : ""}
      ${nova && p.eventos.length ? `<section class="painel"><h2>Eventos de calendário</h2>${p.eventos.map((ev, i) => `<label class="interruptor bloco">
        <input type="checkbox" data-p="eventos.${i}.aceito"${ev.aceito ? " checked" : ""}> <span><strong>${C.esc(ev.descricao)}</strong>, ${C.dataBR(ev.de)} a ${C.dataBR(ev.ate)}, ${ev.unidades === "*" ? "todas as unidades" : C.esc(ev.unidades.join(", "))}.
        <span class="nota">Achado na observação “${C.esc(ev.citacao)}”. Explica os desvios desse mês sem gerar alerta.</span></span></label>`).join("")}</section>` : ""}
      <section class="painel"><h2>Comprovantes</h2><label class="interruptor bloco"><input type="checkbox" data-p="premissa"${p.premissa ? " checked" : ""}>
        <span>Considerar que os comprovantes estão na pasta do cliente <span class="nota">Premissa da demonstração (D9): a planilha não tem coluna de comprovante. Sem ela, cada valor chega pedindo comprovante.</span></span></label></section>
      <div class="form-acoes"><button class="btn" data-clique="colunas">Voltar às colunas</button>
        <button class="btn btn-primario" data-clique="importar">${nova ? `Criar empresa e importar ${p.linhas} linhas` : `Importar ${p.linhas} linhas`}</button></div>`;
  }

  function prontoHTML() {
    const x = r.resumo, alertas = Object.entries(x.alertas || {}).sort();
    const numeros = [["criados", x.criados], ["atualizados com nova versão", x.atualizados], ["complementados", x.complementados], ["sem alteração", x.sem_alteracao],
      ["já importados antes", x.ja_importados], ["ignorados", x.ignoradas], ["em branco", x.em_branco], ["em quarentena", x.quarentena.length]].filter(([, n]) => n);
    return `<section class="painel resultado-import">
      <h2>${C.esc(x.arquivo)} importado</h2>
      <p class="grande-num">${x.linhas} linhas, ${x.combinacoes} itens${x.duplicadas ? `, ${x.duplicadas} em duplicidade` : ""}${x.faltando ? `, ${x.faltando} faltando na empresa` : ""}</p>
      <ul class="numeros">${numeros.map(([t, n]) => `<li><strong>${n}</strong> ${t}</li>`).join("")}</ul>
      ${alertas.length ? `<h3>Alertas nos registros desta importação</h3><ul class="chips">${alertas.map(([k, n]) => `<li class="chip-regra c-${R.SEV[k]}">${C.esc(R.NOME[k])} <strong>${n}</strong></li>`).join("")}</ul>` : ""}
      ${x.quarentena.length ? `<h3>Quarentena</h3><p class="nota">Linhas que não deu para entender. Não foram descartadas: corrija na planilha e importe de novo.</p>
        <div class="rolagem"><table class="tabela"><thead><tr><th scope="col">Linha</th><th scope="col">Motivo</th></tr></thead><tbody>${x.quarentena.map(q => `<tr><td>${q.linha}</td><td>${C.esc(q.motivo)}</td></tr>`).join("")}</tbody></table></div>` : ""}
      <div class="form-acoes"><a class="btn btn-primario" href="#inicio">Ver a visão geral</a><a class="btn" href="#pendencias">Ver pendências</a><button class="btn" data-clique="outra">Importar outra planilha</button></div>
    </section>`;
  }

  E.telas.importar = {
    titulo: "Importar planilha",
    render(el) {
      if (!r) r = { etapa: "arquivo" };
      const titulo = { arquivo: "Importar planilha", colunas: "Colunas", estrutura: r.destino === "atual" ? "O que há de novo" : "Confira a estrutura", pronto: "Importação concluída" }[r.etapa];
      const sub = { arquivo: S.config() ? "Os dados entram na empresa atual, ou numa empresa nova se a planilha for de outra." : "A primeira planilha cria a empresa: você confere a estrutura antes de gravar.",
        colunas: "Confira o que cada coluna significa.", estrutura: "Revise o que encontramos. Nada é gravado antes de você confirmar.", pronto: "As regras já conferiram cada linha." }[r.etapa];
      el.innerHTML = `${C.cabecalho(titulo, sub)}${passosHTML(r.etapa)}<div class="assistente">${{ arquivo: arquivoHTML, colunas: colunasHTML, estrutura: estruturaHTML, pronto: prontoHTML }[r.etapa]()}</div>`;

      const zona = el.querySelector("[data-soltar]");
      if (zona) {
        zona.ondragover = e => { e.preventDefault(); zona.classList.add("sobre"); };
        zona.ondragleave = () => zona.classList.remove("sobre");
        zona.ondrop = e => { e.preventDefault(); zona.classList.remove("sobre"); if (e.dataTransfer.files[0]) abrir(e.dataTransfer.files[0]); };
      }
      el.onchange = e => {
        const t = e.target;
        if (t.dataset.acao === "arquivo" && t.files[0]) return abrir(t.files[0]);
        if (t.dataset.mapa) { r.mapa[t.dataset.mapa] = t.value || undefined; if (!t.value) delete r.mapa[t.dataset.mapa]; return E.app.atualizar(); }
        if (t.name === "destino") { r.destino = t.value; return E.app.atualizar(); }
        if (t.dataset.p) { definir(r.proposta, t.dataset.p, t.type === "checkbox" ? t.checked : t.value); if (t.dataset.recarrega !== undefined || t.type === "checkbox") E.app.atualizar(); }
      };
      el.oninput = e => { if (e.target.dataset.p && e.target.type !== "checkbox" && e.target.tagName !== "SELECT") definir(r.proposta, e.target.dataset.p, e.target.value); };
      el.onclick = e => {
        const b = e.target.closest("[data-clique]");
        if (!b) return;
        const acao = b.dataset.clique;
        if (acao === "voltar" || acao === "outra") r = { etapa: "arquivo" };
        if (acao === "colunas") r.etapa = "colunas";
        if (acao === "estrutura") {
          // A planilha é de uma empresa já cadastrada? Os dados vão para ela. Senão, o analista cria uma nova.
          const detectada = ES.inferirEstrutura(r.leitura.linhas, r.mapa, S.catalogo(), { arquivo: r.leitura.arquivo, textos: r.leitura.textos });
          const igual = S.empresas().find(c => c.empresa.id === N.slug(detectada.empresa.nome));
          if (igual && C.pode("criarEmpresa")) S.trocarEmpresa(igual.empresa.id);
          const cfg = S.config();
          r.proposta = cfg ? ES.inferirEstrutura(r.leitura.linhas, r.mapa, S.catalogo(), { arquivo: r.leitura.arquivo, textos: r.leitura.textos, apelidos: cfg.apelidos_fontes }) : detectada;
          r.destino = !cfg ? "nova" : igual || !C.pode("criarEmpresa") ? "atual" : "nova";
          if (cfg) r.proposta.eventos = r.proposta.eventos.filter(ev => !cfg.eventos.some(x => x.descricao === ev.descricao && x.de === ev.de));
          r.etapa = "estrutura";
        }
        if (acao === "importar") {
          try {
            if (r.destino === "nova") S.criarEmpresa(ES.aplicar(r.proposta));
            else S.alterarEmpresa(c => { const nova = ES.aplicar(r.proposta, c); for (const k of Object.keys(c)) delete c[k]; Object.assign(c, nova); }, "importar");
            r = { etapa: "pronto", resumo: I.importarLinhas(r.leitura, { mapa: r.mapa, premissa: r.proposta.premissa }) };
            E.app.aviso("Planilha importada e conferida.");
          } catch (erro) { return E.app.aviso(erro.message, "erro"); }
        }
        E.app.atualizar();
      };
    }
  };
})(Ecorganiza);
