// Rodar: node src/test/js/lucro-presumido.test.js
const LP = require(process.argv[2] || "../../main/resources/static/lucro-presumido.js");
const a = require('assert');
// Exemplo da RFB (P&R pergunta 11): comércio, R$ 1,5 mi no 1º tri/2026
let r = LP.calcular({ano:2026, atividades:[{tipo:'comercio', receitas:[1500000,0,0,0]}], trimestresAtivos:[true,false,false,false]});
a.strictEqual(r.trimestres[0].baseIrpj, 122000);
a.strictEqual(r.trimestres[0].baseCsll, 180000); // CSLL ainda sem acréscimo no 1º tri/2026
// Sobra do limite passa adiante: 1,0 mi + 1,5 mi -> sem excesso no 2º tri
r = LP.calcular({ano:2027, atividades:[{tipo:'servicos', receitas:[1000000,1500000,1250000,1250000]}]});
a.deepStrictEqual(r.trimestres.map(q=>q.excessoIrpj), [0,0,0,0]);
// Excesso no 1º tri, ano fecha abaixo de 5 mi -> ajuste devolve no 4º
r = LP.calcular({ano:2027, atividades:[{tipo:'servicos', receitas:[2000000,1000000,1000000,500000]}]});
a.strictEqual(r.trimestres[0].irpjAPagar > r.trimestres[0].irpj, true);
a.strictEqual(r.totais.irpj, r.totais.irpjSemLC224);
a.strictEqual(r2(r.trimestres.reduce((s,q)=>s+q.irpjAPagar,0)), r.totais.irpj);
// Ano acima: 2 mi por tri -> excesso anual 3 mi
r = LP.calcular({ano:2027, atividades:[{tipo:'servicos', receitas:[2e6,2e6,2e6,2e6]}]});
a.strictEqual(r.trimestres.reduce((s,q)=>s+q.excessoIrpj,0), 3e6);
// Duas atividades: excesso dividido pela participação
r = LP.calcular({ano:2027, atividades:[{tipo:'comercio', receitas:[1e6,0,0,0]},{tipo:'servicos', receitas:[1e6,0,0,0]}], trimestresAtivos:[true,false,false,false]});
// excesso 750k: 375k comércio (8%->+0,8%) e 375k serviços (32%->+3,2%)
a.strictEqual(r.trimestres[0].acrescimoBaseIrpj, 375000*0.008 + 375000*0.032);
// CSLL 2026: limite anual de 3,75 mi
r = LP.calcular({ano:2026, atividades:[{tipo:'servicos', receitas:[2e6,2e6,2e6,2e6]}]});
a.strictEqual(r.limiteAnualCsll, 3750000);
a.strictEqual(r.trimestres.reduce((s,q)=>s+q.excessoCsll,0), 2.25e6);
function r2(v){return Math.round(v*100)/100}
console.log('ok');
