// Confere o protótipo como ele é usado: sistema vazio → importar a planilha do kit → estrutura proposta → regras
// (gabarito do docs/mapa/02 §4) → permissões por setor → pendências resolvidas no painel → portão → cálculo → planilha exportada
// → reimportação que atualiza sem duplicar. E uma segunda empresa de outro layout.
// Uso (na raiz do repositório): node prototipo/testes/teste_gabarito.js
const fs = require("fs"), path = require("path"), assert = require("assert/strict");
const raiz = path.join(__dirname, "..");
globalThis.XLSX = require(path.join(raiz, "vendor/xlsx.full.min.js"));
for (const f of ["js/ecorganiza.js", "dados/catalogo_fontes.js", "dados/fatores.js", "js/nucleo/normalizacao.js", "js/nucleo/matriz.js",
  "js/nucleo/regras.js", "js/nucleo/portao.js", "js/nucleo/calculo.js", "js/nucleo/estrutura.js", "js/nucleo/acesso.js",
  "js/servicos/armazenamento.js", "js/servicos/importacao.js", "js/servicos/planilha.js", "js/servicos/exportacao.js"]) require(path.join(raiz, f));

const E = globalThis.Ecorganiza, S = E.servicos.estado, I = E.servicos.importacao, X = E.servicos.exportacao, ES = E.nucleo.estrutura, A = E.nucleo.acesso;
const catalogo = E.dados.catalogo, copia = o => JSON.parse(JSON.stringify(o));
const ler = nome => I.lerPlanilha(XLSX.read(fs.readFileSync(path.join(raiz, "demo", nome)), { type: "buffer" }), nome);
S.definirHoje("2026-12-02");   // "Hoje: é dezembro de 2026" (kit)

// 1. Do zero: o assistente lê a planilha do kit e propõe a empresa
const kit = ler("kit_dados_recebidos.xlsx");
assert.equal(kit.aba, "Dados recebidos");
assert.deepEqual(kit.mapa, { id: "ID", unidade: "Unidade", periodo: "Mês", fonte: "Fonte", quantidade: "Quantidade", unidade_medida: "Unidade de medida",
  enviado_por: "Enviado por", canal: "Canal", recebido_em: "Recebido em", observacao: "Observação do cliente" });
const proposta = ES.inferirEstrutura(kit.linhas, kit.mapa, catalogo, { arquivo: kit.arquivo, textos: kit.textos });
assert.equal(proposta.empresa.nome, "Vale Sul Calçados");
assert.deepEqual(proposta.unidades.map(u => [u.id, u.nome, u.tipo]), [["TAQ", "Taquara", "Matriz"], ["PAR", "Parobé", "Unidade"], ["IGR", "Igrejinha", "Unidade"]]);
assert.deepEqual(proposta.tipos.map(t => t.destino), ["eletricidade_comprada", "diesel_frota", "glp_caldeira", "refrigerante_recarga"]);
assert.deepEqual(proposta.pessoas.map(p => [p.nome, p.setor, p.ativo]), [["Marta", "Financeiro", true], ["Carla", "Qualidade", true], ["Jorge", "Manutenção", false], ["Ana", "Manutenção", true]]);
assert.match(proposta.pessoas[2].motivo, /Ana assumiu Igrejinha a partir de out\/2026/);
assert.deepEqual(proposta.eventos.map(e => [e.descricao, e.de, e.ate, e.unidades]), [["Férias coletivas", "2026-01-01", "2026-01-19", "*"]]);

// Base limpa com a empresa criada pela proposta (e ajustes opcionais), já importada
function novaBase(ajustar = c => c) {
  S.reiniciar();
  S.entrar("analista");
  S.criarEmpresa(ajustar(ES.aplicar(copia(proposta))));
  return I.importarLinhas(kit, { mapa: kit.mapa, premissa: true });
}
const linhaDoKit = r => Number((r.versoes[0] || r).origem.linha);
const reg = n => S.registros().find(r => linhaDoKit(r) === n);
const comRegra = regra => S.registros().filter(r => r.alertas.some(a => a.regra === regra && !a.explicado)).map(linhaDoKit).sort((a, b) => a - b);
const portao = () => E.nucleo.portao.verificar({ config: S.config(), catalogo: S.catalogo(), registros: S.registros(), fatores: S.fatores(), de: "2026-01", ate: "2026-10" });
const falhas = v => Object.fromEntries(v.criterios.map(c => [c.id, c.falhas.length]));

// 2. Gabarito (docs 02 §4)
const resumo = novaBase();
assert.equal(S.config().empresa.id, "vale-sul-calcados");
assert.deepEqual([resumo.linhas, resumo.combinacoes, resumo.duplicadas, resumo.faltando], [120, 119, 1, 1]);
assert.deepEqual(S.avaliacao().faltantes.map(f => f.chave), ["vale-sul-calcados|TAQ|diesel_frota|-|2026-09"]);
assert.deepEqual(comRegra("R02"), [48, 49]);
assert.deepEqual(comRegra("R03"), [79]);
assert.deepEqual(comRegra("R05"), [65, 81, 85, 89]);
assert.deepEqual(comRegra("R06"), [17, 102]);
assert.deepEqual(comRegra("R07"), [109]);
assert.deepEqual(comRegra("R08"), [16, 32, 76, 88]);
for (const r of ["R04", "R09", "R10", "R12", "R14", "R15", "R16"]) assert.deepEqual(comRegra(r), [], r);
// R11: 18 meses com o 1º envio atrasado + Parobé mar, cujo reenvio por e-mail (22/04, o duplicado) também passou do prazo
const atrasos = new Set(S.registros().filter(r => r.alertas.some(a => a.regra === "R11")).map(r => `${r.unidade}|${r.periodo}`));
assert.deepEqual([atrasos.size, comRegra("R11").length], [19, 72]);
assert.deepEqual([reg(17).valor_normalizado, reg(102).valor_normalizado], [63400, 3100]);
let v = portao();
assert.deepEqual(falhas(v), { G1: 1, G2: 1, G3: 8, G4: 0, G5: 0, G6: 0 });
assert.deepEqual([v.pendencias, v.prontos, v.itens], [10, 110, 120]);
S.estimado(reg(109), "Jorge (WhatsApp): a conta sumiu, coloquei o valor que eu lembrava");
assert.deepEqual(comRegra("R09"), [109]);
assert.equal(E.nucleo.regras.nivelEvidencia(reg(109)), "E");
const de_novo = I.importarLinhas(kit, { mapa: kit.mapa });   // reimportar o mesmo arquivo não duplica
assert.deepEqual([de_novo.ja_importados, de_novo.criados], [120, 0]);

// Variações do gabarito
novaBase(c => ({ ...c, eventos: [] }));
assert.equal(comRegra("R07").length, 10);
E.dados.catalogo = copia(catalogo); E.dados.catalogo.find(f => f.id === "glp_caldeira").desvio_max = 0.30;
novaBase();
assert.deepEqual(comRegra("R07"), [23, 27, 107, 109]);
E.dados.catalogo = catalogo;
novaBase(c => ({ ...c, responsabilidades: c.responsabilidades.filter(r => r.pessoa !== "ana") }));
assert.deepEqual(comRegra("R10"), [117, 118, 119, 120]);

// 3. Perfis e escopo: cada pessoa entra e só mexe no seu setor
novaBase();
assert.deepEqual(S.contas().map(c => c.login), ["analista", "marta", "carla", "jorge", "ana"]);
assert.throws(() => S.entrar("jorge"), /desativada/);
S.entrar("marta");
assert.ok(A.alcanca(S.usuario(), S.config(), "TAQ", "glp_caldeira"));
assert.ok(!A.alcanca(S.usuario(), S.config(), "PAR", "glp_caldeira"));
assert.throws(() => S.corrigir(reg(79), 3000, "kg", "tentativa"), /outro setor/);
assert.throws(() => S.decidir(reg(17), "R06", "tentativa"), /perfil/);
S.corrigir(reg(17), 63400, "kWh", "Conferi na fatura: 63,4 MWh");   // a própria Marta corrige um dado dela
assert.equal(reg(17).status, "aprovado");
S.entrar("analista");

// 4. Demonstração de ponta a ponta (roteiro do docs 00 §8): as 10 pendências resolvidas no painel da revisão
novaBase();
const M = E.nucleo.matriz, pendentes = () => S.itens().filter(i => ["falta", "conferir", "duplicado"].includes(i.st));
const contagem = () => S.itens().reduce((n, i) => ({ ...n, [i.st]: (n[i.st] || 0) + 1 }), {});
assert.deepEqual(contagem(), { ok: 110, conferir: 8, duplicado: 1, falta: 1, futuro: 24 });
const antes = X.pastaDeTrabalho();
assert.deepEqual(antes.map(a => a.nome), ["Dados padronizados", "Resumo por mês", "Pendências"]);
assert.deepEqual([antes[0].linhas.length - 1, antes[2].linhas.length - 1], [110, 10]);   // só o conferido vai para a aba de dados
assert.match(X.oQueFazer(pendentes().find(i => i.st === "falta")), /Não veio na planilha/);
// Faltando: o diesel de setembro de Taquara, preenchido no painel em nome de quem responde por ele
const marta = M.responsavel(S.config(), "TAQ", "diesel_frota", "2026-09");
S.receber({ unidade: "TAQ", fonte: "diesel_frota", periodo: "2026-09", valor_original: 2790, unidade_original: "L", tipo_valor: "medido", observacao: "", extras: {},
  evidencias: [{ nome: "nota_diesel_TAQ_2026-09.pdf", nivel: "A", em: S.hoje(), por: "Analista" }],
  origem: { enviado_por: marta.id, remetente: marta.nome, preenchido_por: "Analista", canal: "Ecorganiza", recebido_em: S.hoje(), arquivo: null, linha: null } });
S.reavaliar();
S.manter(reg(48));                                                   // veio duas vezes: o da planilha vale
S.corrigir(reg(79), 3105, "kg", "Corrigido no Ecorganiza");          // quantidade escrita em texto: veio sem comprovante,
S.anexar(reg(79), "nf_glp_PAR_2026-10.pdf", "A");                    // então o painel pede a nota junto
for (const n of [17, 102]) S.decidir(reg(n), "R06", "Conversão conferida");
S.corrigir(reg(109), 47910, "kWh", "Corrigido no Ecorganiza");       // fora do normal
const OS = { 16: ["OS-2026-041", "Split da administração"], 32: ["OS-2026-087", "Split da administração"], 76: ["OS-2026-112", "Ar-condicionado da expedição"], 88: ["OS-2026-019", "Split do refeitório"] };
for (const [n, [os, equipamento]] of Object.entries(OS)) {
  const r = reg(Number(n));
  assert.equal(S.receber({ unidade: r.unidade, fonte: r.fonte, periodo: r.periodo, evidencias: [], extras: { ordem_servico: os, equipamento }, origem: { ...r.origem, remetente: "Analista" } }).resultado, "complementado");
}
S.reavaliar();
assert.deepEqual(pendentes().map(i => i.chave), []);
assert.deepEqual([reg(17).status, reg(49).status], ["aprovado", "arquivado"]);
v = portao();
assert.ok(v.ok, JSON.stringify(falhas(v)));
const calc = E.nucleo.calculo.calcular({ catalogo: S.catalogo(), fatores: S.fatores(), aprovados: v.aprovados });
assert.ok(calc.demonstrativo && calc.porEscopo[1] > 0 && calc.porEscopo[2] > 0);
assert.equal(calc.linhas.find(l => l.id === reg(76).id).tco2e.toFixed(3), "34.623");   // 18 kg × 1.923,5 ÷ 1000 (docs 03, P4)

// 5. A planilha exportada: as abas, o cabeçalho na linha 1 e o .xlsx lido de volta
S.salvarCalculo({ em: new Date().toISOString(), de: v.de, ate: v.ate, assinatura: E.nucleo.calculo.assinatura(v.aprovados, S.fatores()), resultado: calc });
const abas = X.pastaDeTrabalho({ calculo: S.ultimoCalculo() });
assert.deepEqual(abas.map(a => a.nome), ["Dados padronizados", "Resumo por mês", "Emissões"]);   // sem pendência, sem aba de pendências
const wb = XLSX.read(E.servicos.planilha.gerar(abas), { type: "array" });
assert.deepEqual(wb.SheetNames, abas.map(a => a.nome));
const dados = XLSX.utils.sheet_to_json(wb.Sheets["Dados padronizados"], { header: 1 }), col = t => dados[0].indexOf(t);
assert.deepEqual(dados[0], abas[0].colunas.map(c => c.titulo));
assert.equal(dados.length - 1, 120);
const maio = dados.find(l => l[col("Quantidade")] === 63400);
assert.equal(XLSX.SSF.format("yyyy-mm", maio[col("Mês")]), "2026-05");
assert.deepEqual([maio[col("Unidade")], maio[col("Unidade de medida")], maio[col("Valor")]], ["Taquara", "kWh", "Medido"]);
assert.match(maio[col("Observação")], /Chegou como 63,4 MWh/);
assert.match(maio[col("Origem")], /kit_dados_recebidos\.xlsx, linha \d+/);
assert.equal(wb.Sheets["Dados padronizados"]["!autofilter"]?.ref, `A1:${XLSX.utils.encode_col(dados[0].length - 1)}121`);
assert.equal(XLSX.utils.sheet_to_json(wb.Sheets["Resumo por mês"], { header: 1 })[0][0], "Vale Sul Calçados");

// 6. Importar de novo atualiza sem duplicar: valor mudado vira versão nova, mês novo entra, linha igual não muda nada
const base = kit.linhas.find(l => Number(l.ID) === linhaDoKit(reg(17))), igual = kit.linhas.find(l => Number(l.ID) === 1);
const linha = (l, mudar) => kit.cabecalhos.map(h => h in mudar ? mudar[h] : l[h]);
const folha = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(folha, XLSX.utils.aoa_to_sheet([kit.cabecalhos, linha(base, { ID: "N1", Quantidade: 64000, "Unidade de medida": "kWh" }),
  linha(igual, { ID: "N2" }), linha(base, { ID: "N3", "Mês": "2026-11", Quantidade: 61000, "Unidade de medida": "kWh", "Recebido em": "01/12/2026" })]), "Dados recebidos");
const atualizacao = I.lerPlanilha(XLSX.read(XLSX.write(folha, { type: "array", bookType: "xlsx" }), { type: "array" }), "vale_sul_atualizacao.xlsx");
const r3 = I.importarLinhas(atualizacao, { mapa: atualizacao.mapa });
assert.deepEqual([r3.criados, r3.atualizados, r3.sem_alteracao, r3.quarentena.length], [1, 1, 1, 0]);
assert.deepEqual([reg(17).valor_normalizado, S.registros().filter(r => r.chave === reg(17).chave && E.nucleo.regras.ativo(r)).length], [64000, 1]);
assert.equal(S.itens().find(i => i.chave === M.chave("vale-sul-calcados", "TAQ", reg(17).fonte, "2026-11")).reg.valor_normalizado, 61000);
const r4 = I.importarLinhas(atualizacao, { mapa: atualizacao.mapa });   // a mesma planilha de novo: nada muda
assert.deepEqual([r4.criados, r4.atualizados, r4.ja_importados + r4.sem_alteracao], [0, 0, 3]);

// A planilha de novembro (demo): o mês novo, o setembro que faltou e o outubro que tinha vindo "a confirmar"
novaBase();
const novembro = I.importarLinhas(ler("vale_sul_novembro.xlsx"));
assert.deepEqual([novembro.criados, novembro.atualizados, novembro.quarentena.length], [13, 1, 0]);
assert.deepEqual(contagem(), { ok: 124, conferir: 7, duplicado: 1, futuro: 12 });

// 7. Outra empresa, outro layout: título em cima, colunas com outros nomes, tipos da lista da equipe e um tipo novo
const outra = ler("outra_empresa_exemplo.xlsx");
assert.deepEqual(outra.mapa, { unidade: "Filial", periodo: "Competência", fonte: "Item", quantidade: "Consumo", unidade_medida: "Unid.",
  enviado_por: "Responsável", setor: "Setor", recebido_em: "Data de envio", observacao: "Obs." });
const p2 = ES.inferirEstrutura(outra.linhas, outra.mapa, S.catalogo(), { arquivo: outra.arquivo, textos: outra.textos });
assert.equal(p2.empresa.nome, "Distribuidora Exemplo B");
const destino = Object.fromEntries(p2.tipos.map(t => [t.texto, t.destino]));
assert.deepEqual(destino, { "Energia elétrica": "eletricidade_comprada", "GLP (fogões e refeitórios)": "glp_cozinha", "Gasolina (frota própria)": "gasolina_frota",
  "Diesel (geradores)": "diesel_gerador", "Gases refrigerantes R-32": "refrigerante_recarga", "Gases refrigerantes R-410A": "refrigerante_recarga",
  "Resíduos orgânicos": "residuos_organicos", "Resíduos recicláveis e rejeitos": "residuos_reciclaveis", "Efluentes e esgoto": "efluentes", "Água": ES.NOVO });
S.criarEmpresa(ES.aplicar(p2));
const r2 = I.importarLinhas(outra, { mapa: outra.mapa });
assert.deepEqual([r2.criados, r2.quarentena.length], [109, 0]);
assert.ok(S.catalogo().some(t => t.id === "extra_agua" && t.escopo === 0));   // Água: indicador fora do inventário de GEE
const bruno = S.config().responsabilidades.filter(r => r.pessoa === "bruno");
assert.deepEqual(bruno.map(r => [r.unidade, r.fonte]), [["*", ["refrigerante_recarga"]]]);   // setor de manutenção: refrigerante em todas as unidades
S.entrar("bruno");
assert.ok(A.alcanca(S.usuario(), S.config(), "CD", "refrigerante_recarga") && !A.alcanca(S.usuario(), S.config(), "CD", "eletricidade_comprada"));
S.entrar("analista");
assert.deepEqual(S.empresas().map(c => c.empresa.id), ["vale-sul-calcados", "distribuidora-exemplo-b"]);

console.log("OK: do zero ao inventário, gabarito do docs/mapa/02 §4, perfis por setor, planilha exportada, reimportação e segunda empresa conferidos.");
console.log(`Inventário jan–out/2026 da Vale Sul (DEMONSTRATIVO): ${calc.total.toFixed(1)} tCO2e (Escopo 1: ${calc.porEscopo[1].toFixed(1)}, Escopo 2: ${calc.porEscopo[2].toFixed(1)})`);
