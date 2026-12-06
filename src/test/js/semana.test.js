// Teste das funções puras da tela. Rodar com: node src/test/js/semana.test.js
const assert = require('node:assert/strict');
const { inicioDaSemana, diasDaSemana, diasDoMes, paraIso, percentualMeta, diasAte, corDoCurso } =
    require('../../main/resources/static/semana.js');

// Meses do Date começam em 0: new Date(2026, 11, 8) é 08/12/2026.
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 8))), '2026-12-07');  // terça → segunda
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 7))), '2026-12-07');  // segunda → ela mesma
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 13))), '2026-12-07'); // domingo → segunda anterior

assert.deepEqual(diasDaSemana(new Date(2026, 11, 28)), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
]);

// Dezembro/2026 começa numa terça e termina numa quinta: 5 semanas, de 30/11 a 03/01.
const dezembro = diasDoMes(new Date(2026, 11, 15));
assert.equal(dezembro.length, 35);
assert.equal(dezembro[0], '2026-11-30');
assert.equal(dezembro.at(-1), '2027-01-03');
assert.equal(diasDoMes(new Date(2021, 1, 10)).length, 28); // fev/2021: começa na segunda e tem 28 dias, só 4 semanas

assert.equal(percentualMeta(112, 150), 75);
assert.equal(percentualMeta(200, 150), 100);
assert.equal(percentualMeta(0, 150), 0);

assert.equal(diasAte('2026-12-19', '2026-12-08'), 11);
assert.equal(diasAte('2026-12-07', '2026-12-08'), -1);
assert.equal(diasAte('2027-01-01', '2026-12-31'), 1);

// Cor do curso: paleta fixa de 6 cores, escolhida pelo id.
assert.equal(corDoCurso(1), 'var(--curso-1)');
assert.equal(corDoCurso(6), corDoCurso(0));
assert.equal(new Set([0, 1, 2, 3, 4, 5].map(corDoCurso)).size, 6);

console.log('OK');

// situacaoDoDia(data, hoje, cursoId, quantidade, inicioDoCurso)
const { situacaoDoDia } = require('../../main/resources/static/semana.js');
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 5, '2026-12-01'), 'feito');
assert.equal(situacaoDoDia('2026-12-10', '2026-12-10', 1, 5, '2026-12-01'), 'feito');   // hoje com registro
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 0, '2026-12-01'), 'perdido'); // corrigido para 0
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 0, '2026-12-07'), 'perdido'); // no dia do início
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 0, '2026-12-08'), null);      // antes do início
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 0, undefined), null);         // curso sem histórico
assert.equal(situacaoDoDia('2026-12-10', '2026-12-10', 1, 0, '2026-12-01'), null);      // hoje ainda dá tempo
assert.equal(situacaoDoDia('2026-12-12', '2026-12-10', 1, 0, '2026-12-01'), null);      // futuro
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', null, 0, '2026-12-01'), null);   // dia livre
console.log('situacaoDoDia OK');

// resumoDaSemana(dias): soma o feito e o previsto por curso, e conta dias feitos e perdidos.
const { resumoDaSemana, PALETA } = require('../../main/resources/static/semana.js');
const java = { id: 1, nome: 'Java', unidade: 'Aulas' }, cnh = { id: 2, nome: 'CNH', unidade: 'módulos' };
assert.deepEqual(resumoDaSemana([
    { curso: cnh, feito: 0, ritmo: 3, situacao: null },
    { curso: java, feito: 12, ritmo: 10, situacao: 'feito' },
    { curso: cnh, feito: 0, ritmo: 3, situacao: 'perdido' },
    { curso: java, feito: 0, ritmo: null, situacao: null },   // sem meta: previsto 0
    { curso: null, feito: 0, ritmo: null, situacao: null },   // dia livre
]), {
    cursos: [{ id: 2, nome: 'CNH', unidade: 'módulos', feito: 0, previsto: 6 }, { id: 1, nome: 'Java', unidade: 'aulas', feito: 12, previsto: 10 }],
    feitos: 1, perdidos: 1,
});
assert.deepEqual(resumoDaSemana([{ curso: java, feito: 0, ritmo: 0, situacao: null }]), { cursos: [], feitos: 0, perdidos: 0 });
assert.equal(PALETA.length, 6);
assert.ok(!PALETA.includes('#4c5fd5'), 'paleta nova (sem o azul antigo)');
console.log('resumoDaSemana OK');

// sequencia(situações do mais antigo ao mais novo)
const { sequencia } = require('../../main/resources/static/semana.js');
assert.equal(sequencia(['feito', null, 'feito', 'feito']), 3);           // dia livre no meio não quebra
assert.equal(sequencia(['feito', 'perdido', 'feito', null]), 1);         // hoje sem estudo não quebra; o perdido sim
assert.equal(sequencia(['perdido']), 0);
assert.equal(sequencia([]), 0);
console.log('sequencia OK');

// Folga: sem estudo vira 'folga' (nunca 'perdido'); com estudo continua 'feito'.
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 0, '2026-12-01', true), 'folga');
assert.equal(situacaoDoDia('2026-12-07', '2026-12-10', 1, 3, '2026-12-01', true), 'feito');
assert.equal(sequencia(['feito', 'folga', 'feito']), 2); // folga não quebra

// previsaoTermino(restante, feito no período, dias do período, hoje)
const { previsaoTermino, nivelDoDia } = require('../../main/resources/static/semana.js');
assert.equal(previsaoTermino(28, 28, 28, '2026-12-06'), '2027-01-03');  // 1 por dia, 28 dias, vira o ano
assert.equal(previsaoTermino(10, 0, 28, '2026-12-06'), null);           // sem estudo, sem previsão
assert.equal(previsaoTermino(0, 5, 28, '2026-12-06'), '2026-12-06');    // já terminou
assert.equal(previsaoTermino(5, 14, 28, '2026-12-06'), '2026-12-16');   // meio por dia: 10 dias

assert.equal(nivelDoDia(0, 10), 0);
assert.equal(nivelDoDia(1, 10), 1);
assert.equal(nivelDoDia(10, 10), 4);
assert.equal(nivelDoDia(6, 10), 3);
console.log('previsao e mapa OK');

const { maiorSequencia, somaPorSemana, estatisticas } = require('../../main/resources/static/semana.js');
assert.equal(maiorSequencia(['feito', 'feito', 'perdido', 'feito', null, 'folga', 'feito', 'feito']), 3);
assert.equal(maiorSequencia([]), 0);

// 3 semanas terminando na de 07/12/2026; o registro de 01/12 cai na semana de 30/11.
assert.deepEqual(somaPorSemana([
    { data: '2026-12-01', quantidade: 5 }, { data: '2026-12-06', quantidade: 2 },
    { data: '2026-12-08', quantidade: 3 }, { data: '2026-10-01', quantidade: 99 }, // fora do período
], '2026-12-07', 3), [
    { segunda: '2026-11-23', total: 0 }, { segunda: '2026-11-30', total: 7 }, { segunda: '2026-12-07', total: 3 },
]);

const est = estatisticas([
    { data: '2026-11-30', situacao: 'feito' },   // segunda
    { data: '2026-12-01', situacao: 'perdido' }, // terça
    { data: '2026-12-07', situacao: 'feito' },   // segunda
    { data: '2026-12-08', situacao: null },
]);
assert.deepEqual(est.porDiaDaSemana[0], { feitos: 2, perdidos: 0 });
assert.deepEqual(est.porDiaDaSemana[1], { feitos: 0, perdidos: 1 });
assert.deepEqual(est.porMes, [{ mes: '2026-11', diasEstudados: 1 }, { mes: '2026-12', diasEstudados: 1 }]);
assert.equal(est.maiorSequencia, 1);
console.log('estatisticas OK');
