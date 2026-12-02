// Confere o protótipo contra o gabarito de docs/mapa/02 §4 e roda a demonstração de ponta a ponta.
// Uso (na raiz do repositório): node prototipo/testes/teste_gabarito.js
const fs = require("fs"), path = require("path"), assert = require("assert/strict");
const raiz = path.join(__dirname, "..");
globalThis.XLSX = require(path.join(raiz, "vendor/xlsx.full.min.js"));
for (const f of ["js/ecorganiza.js", "dados/catalogo_fontes.js", "dados/empresa_vale_sul.js", "dados/empresa_b.js", "dados/fatores.js",
  "js/nucleo/normalizacao.js", "js/nucleo/matriz.js", "js/nucleo/regras.js", "js/nucleo/portao.js", "js/nucleo/calculo.js",
  "js/servicos/armazenamento.js", "js/servicos/importacao.js", "js/servicos/exportacao.js"]) require(path.join(raiz, f));

const E = globalThis.Ecorganiza, S = E.servicos.estado, I = E.servicos.importacao, X = E.servicos.exportacao;
const valeSul = E.dados.empresas[0], catalogo = E.dados.catalogo, copia = o => JSON.parse(JSON.stringify(o));
const planilha = nome => XLSX.read(fs.readFileSync(path.join(raiz, "demo", nome)), { type: "buffer" });
S.definirHoje("2026-12-02");   // "Hoje: é dezembro de 2026" (kit)

// Importa o kit numa base limpa, com ajustes opcionais na configuração ou no catálogo.
function importarKit({ config = valeSul, cat = catalogo } = {}) {
  E.dados.empresas[0] = config;
  E.dados.catalogo = cat;
  S.reiniciar();
  return I.importarPlanilha(planilha("kit_dados_recebidos.xlsx"), "kit_dados_recebidos.xlsx");
}
const linhaDoKit = r => Number((r.versoes[0] || r).origem.linha);
const reg = n => S.registros().find(r => linhaDoKit(r) === n);
const comRegra = regra => S.registros().filter(r => r.alertas.some(a => a.regra === regra && !a.explicado)).map(linhaDoKit).sort((a, b) => a - b);
const portao = () => E.nucleo.portao.verificar({ config: S.config(), catalogo: E.dados.catalogo, registros: S.registros(), fatores: E.dados.fatores, de: "2026-01", ate: "2026-10" });
const falhas = v => Object.fromEntries(v.criterios.map(c => [c.id, c.falhas.length]));

// 1. Gabarito (docs 02 §4)
const resumo = importarKit();
assert.deepEqual([resumo.linhas, resumo.combinacoes, resumo.duplicadas, resumo.faltando], [120, 119, 1, 1]);
assert.deepEqual(S.avaliacao().faltantes.map(f => f.chave), ["vale-sul|TAQ|diesel_frota|-|2026-09"]);
assert.deepEqual(comRegra("R02"), [48, 49]);
assert.deepEqual(comRegra("R03"), [79]);
assert.deepEqual(comRegra("R05"), [65, 81, 85, 89]);
assert.deepEqual(comRegra("R06"), [17, 102]);
assert.deepEqual(comRegra("R07"), [109]);
assert.deepEqual(comRegra("R08"), [16, 32, 76, 88]);
for (const r of ["R04", "R09", "R10", "R12", "R14", "R15", "R16"]) assert.deepEqual(comRegra(r), [], r);
// R11: 18 meses com o 1º envio atrasado + Parobé mar, cujo reenvio por e-mail (22/04, o duplicado) também passou do prazo
const atrasos = new Set(S.registros().filter(r => r.alertas.some(a => a.regra === "R11")).map(r => `${r.unidade}|${r.periodo}`));
assert.equal(atrasos.size, 19);
assert.equal(comRegra("R11").length, 72);
assert.equal(reg(17).valor_normalizado, 63400);
assert.equal(reg(102).valor_normalizado, 3100);
let v = portao();
assert.deepEqual(falhas(v), { G1: 1, G2: 1, G3: 8, G4: 0, G5: 0, G6: 0 });
assert.deepEqual([v.pendencias, v.prontos, v.itens], [10, 110, 120]);

// O analista registra a mensagem do Jorge (valor lembrado de memória): R09 e evidência E
S.estimado(reg(109), "Jorge (WhatsApp): a conta sumiu, coloquei o valor que eu lembrava");
assert.deepEqual(comRegra("R09"), [109]);
assert.equal(E.nucleo.regras.nivelEvidencia(reg(109)), "E");

// Reimportar o mesmo arquivo do kit não duplica nada
const de_novo = I.importarPlanilha(planilha("kit_dados_recebidos.xlsx"), "kit_dados_recebidos.xlsx");
assert.deepEqual([de_novo.ja_importados, de_novo.criados], [120, 0]);

// 2. Variações do gabarito
const semEvento = copia(valeSul); semEvento.eventos = [];
importarKit({ config: semEvento });
assert.equal(comRegra("R07").length, 10);
const glp30 = copia(catalogo); glp30.find(f => f.id === "glp_caldeira").desvio_max = 0.30;
importarKit({ cat: glp30 });
assert.deepEqual(comRegra("R07"), [23, 27, 107, 109]);
const semAna = copia(valeSul); semAna.responsabilidades = semAna.responsabilidades.filter(r => r.pessoa !== "ana");
importarKit({ config: semAna });
assert.deepEqual(comRegra("R10"), [117, 118, 119, 120]);

// 3. Demonstração de ponta a ponta (roteiro do docs 00 §8)
importarKit();
S.anexar(reg(17), "fatura_TAQ_2026-05.pdf", "A", "Analista ESG Now");                     // cenário 1: conversão conferida
S.decidir(reg(17), "R06", "Conferido com a fatura de maio (63,4 MWh)");
assert.equal(reg(17).status, "aprovado");
S.manter(reg(48));                                                                          // cenário 2: duplicidade
assert.equal(reg(49).status, "arquivado");
S.estimado(reg(109), "Jorge (WhatsApp): valor lembrado de memória");                        // cenário 3: suspeito sem evidência
S.pedir(reg(109), "Envie a 2ª via da conta de agosto");
assert.equal(reg(109).status, "aguardando_cliente");
assert.ok(X.modeloDePendencias().every(l => l.pendencia));
const respostas = I.importarPlanilha(planilha("correcoes_demo.xlsx"), "correcoes_demo.xlsx");   // o cliente respondeu na planilha
assert.equal(respostas.quarentena.length, 0);
v = portao();
assert.ok(v.ok, JSON.stringify(falhas(v)));
assert.equal(v.prontos, 120);
const calc = E.nucleo.calculo.calcular({ catalogo: E.dados.catalogo, fatores: E.dados.fatores, aprovados: v.aprovados });
assert.ok(calc.demonstrativo && calc.porEscopo[1] > 0 && calc.porEscopo[2] > 0);
assert.equal(calc.linhas.find(l => l.id === reg(76).id).tco2e.toFixed(3), "34.623");   // 18 kg × 1.923,5 ÷ 1000 (docs 03, P4)
assert.equal(reg(49).status, "arquivado");   // o duplicado continua guardado, só não conta

// Empresa B: outra estrutura, outra matriz, sem tocar no código
S.trocarEmpresa("distribuidora-b");
assert.equal(E.nucleo.matriz.itensEsperados(S.config()).length, 60);

console.log("OK: gabarito do docs/mapa/02 §4 e demonstração de ponta a ponta conferidos.");
console.log(`Inventário jan–out/2026 (DEMONSTRATIVO): ${calc.total.toFixed(1)} tCO2e · Escopo 1: ${calc.porEscopo[1].toFixed(1)} · Escopo 2: ${calc.porEscopo[2].toFixed(1)}`);
