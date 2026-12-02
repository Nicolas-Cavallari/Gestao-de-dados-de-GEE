// Confere o protótipo como ele é usado: sistema vazio → importar a planilha do kit → estrutura proposta → regras
// (gabarito do docs/mapa/02 §4) → permissões por setor → correções → portão → cálculo. E uma segunda empresa de outro layout.
// Uso (na raiz do repositório): node prototipo/testes/teste_gabarito.js
const fs = require("fs"), path = require("path"), assert = require("assert/strict");
const raiz = path.join(__dirname, "..");
globalThis.XLSX = require(path.join(raiz, "vendor/xlsx.full.min.js"));
for (const f of ["js/ecorganiza.js", "dados/catalogo_fontes.js", "dados/fatores.js", "js/nucleo/normalizacao.js", "js/nucleo/matriz.js",
  "js/nucleo/regras.js", "js/nucleo/portao.js", "js/nucleo/calculo.js", "js/nucleo/estrutura.js", "js/nucleo/acesso.js",
  "js/servicos/armazenamento.js", "js/servicos/importacao.js", "js/servicos/exportacao.js"]) require(path.join(raiz, f));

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

// 4. Demonstração de ponta a ponta (roteiro do docs 00 §8)
novaBase();
S.anexar(reg(17), "fatura_TAQ_2026-05.pdf", "A");
S.decidir(reg(17), "R06", "Conferido com a fatura de maio (63,4 MWh)");
S.manter(reg(48));
S.estimado(reg(109), "Jorge (WhatsApp): valor lembrado de memória");
S.pedir(reg(109), "Envie a 2ª via da conta de agosto");
assert.deepEqual([reg(17).status, reg(49).status, reg(109).status], ["aprovado", "arquivado", "aguardando_cliente"]);
assert.ok(X.modeloDePendencias().every(l => l.pendencia));
const respostas = I.importarModelo(ler("correcoes_demo.xlsx"));
assert.equal(respostas.quarentena.length, 0, JSON.stringify(respostas.quarentena));
v = portao();
assert.ok(v.ok, JSON.stringify(falhas(v)));
const calc = E.nucleo.calculo.calcular({ catalogo: S.catalogo(), fatores: S.fatores(), aprovados: v.aprovados });
assert.ok(calc.demonstrativo && calc.porEscopo[1] > 0 && calc.porEscopo[2] > 0);
assert.equal(calc.linhas.find(l => l.id === reg(76).id).tco2e.toFixed(3), "34.623");   // 18 kg × 1.923,5 ÷ 1000 (docs 03, P4)

// 5. Outra empresa, outro layout: título em cima, colunas com outros nomes, tipos da lista da equipe e um tipo novo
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

console.log("OK: do zero ao inventário, gabarito do docs/mapa/02 §4, perfis por setor e segunda empresa conferidos.");
console.log(`Inventário jan–out/2026 da Vale Sul (DEMONSTRATIVO): ${calc.total.toFixed(1)} tCO2e · Escopo 1: ${calc.porEscopo[1].toFixed(1)} · Escopo 2: ${calc.porEscopo[2].toFixed(1)}`);
