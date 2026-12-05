// Teste das funções puras da tela. Rodar com: node src/test/js/semana.test.js
const assert = require('node:assert/strict');
const { inicioDaSemana, diasDaSemana, paraIso, percentualMeta, diasAte, corDoCurso } =
    require('../../main/resources/static/semana.js');

// Meses do Date começam em 0: new Date(2026, 11, 8) é 08/12/2026.
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 8))), '2026-12-07');  // terça → segunda
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 7))), '2026-12-07');  // segunda → ela mesma
assert.equal(paraIso(inicioDaSemana(new Date(2026, 11, 13))), '2026-12-07'); // domingo → segunda anterior

assert.deepEqual(diasDaSemana(new Date(2026, 11, 28)), [
    '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
    '2027-01-01', '2027-01-02', '2027-01-03',
]);

assert.equal(percentualMeta(112, 150), 75);
assert.equal(percentualMeta(200, 150), 100);
assert.equal(percentualMeta(0, 150), 0);

assert.equal(diasAte('2026-12-19', '2026-12-08'), 11);
assert.equal(diasAte('2026-12-07', '2026-12-08'), -1);
assert.equal(diasAte('2027-01-01', '2026-12-31'), 1);

// Cor do curso: paleta fixa de 6 cores frias, escolhida pelo id.
assert.equal(corDoCurso(1), '#2f9e95');
assert.equal(corDoCurso(6), corDoCurso(0));
assert.equal(new Set([0, 1, 2, 3, 4, 5].map(corDoCurso)).size, 6);

console.log('OK');
