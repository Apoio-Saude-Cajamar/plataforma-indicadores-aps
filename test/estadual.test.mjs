import test from 'node:test';
import assert from 'node:assert/strict';
await import('../painel/js/estadual-regras.js');
const R = globalThis.ESTADUAL_REGRAS;

test('os pesos somam 10', () => assert.equal(+R.ITENS.reduce((t, i) => t + i.peso, 0).toFixed(6), 10));
test('cobertura da eSF: 20 equipes em 100 mil dá 70%', () => { assert.equal(R.cobertura(20, 100000), 70); assert.equal(R.esf(20, 100000).pct, 1); assert.equal(R.esf(19, 100000).pct, 0.5); assert.equal(R.esf(5, 100000).pct, 0.25); assert.equal(R.esf(4, 100000).pct, 0); });
test('vacina: de 95% ou mais', () => {
  assert.equal(R.vacina(98, 99, 90, 95).pct, 1);
  assert.equal(R.vacina(93, 99, 90, 95).pct, 0.75);
  assert.equal(R.vacina(80, 99, 90, 95).pct, 0);
});
test('vacina: entre a mediana e 95%', () => {
  assert.equal(R.vacina(94, 92, 90, 95).pct, 1);
  assert.equal(R.vacina(91, 92, 90, 95).pct, 0.75);
  assert.equal(R.vacina(89, 92, 90, 95).pct, 0);
});
test('vacina: abaixo da mediana', () => {
  assert.equal(R.vacina(91, 85, 90, 95).pct, 1);
  assert.equal(R.vacina(86, 85, 90, 95).pct, 0.5);
  assert.equal(R.vacina(80, 85, 90, 95).pct, 0);
});
test('vacina sem dado fica pendente', () => assert.equal(R.vacina(98, null, 90, 95).pct, null));
test('internações, sífilis e LIRAa', () => {
  assert.equal(R.internacoes(20, 25).pct, 1); assert.equal(R.internacoes(25, 25).pct, 0.5);
  assert.equal(R.sifilis(90).pct, 1);
  assert.equal(R.sifilis(87.5).pct, R.SIFILIS_TRANSITORIA ? 1 : 0, 'regra transitória da SES: 100% para todos');
  assert.equal(R.sifilis(null).pct, R.SIFILIS_TRANSITORIA ? 1 : null);
  assert.equal(R.liraa(1).pct, 1); assert.equal(R.liraa(0).pct, 0);
});
test('mortalidade infantil por quartil', () => {
  assert.equal(R.mortalidade(1, 5, 1, 6).pct, 1); assert.equal(R.mortalidade(2, 9, 1, 6).pct, 0.5); assert.equal(R.mortalidade(3, 12, 1, 6).pct, 0);
  assert.equal(R.mortalidade(1, 6, 2, 9).pct, 1); assert.equal(R.mortalidade(2, 8, 2, 9).pct, 1); assert.equal(R.mortalidade(2, 10, 2, 9).pct, 0.5);
  assert.equal(R.mortalidade(2, 9, 3, 12).pct, 1); assert.equal(R.mortalidade(3, 11, 3, 12).pct, 0.5); assert.equal(R.mortalidade(3, 13, 3, 12).pct, 0);
});
test('nota: soma ponderada e ponto extra', () => {
  const todos = R.ITENS.map(i => ({ peso: i.peso, pct: 1 }));
  assert.equal(R.nota(todos, true).final, 1);
  const meio = R.ITENS.map(i => ({ peso: i.peso, pct: 0.5 }));
  assert.ok(Math.abs(R.nota(meio, false).final - 0.5) < 1e-9);
  assert.ok(Math.abs(R.nota(meio, true).final - 0.6) < 1e-9);
  const parcial = [{ peso: 1.3, pct: 1 }, { peso: 0.8, pct: null }];
  assert.equal(R.nota(parcial, false).completo, false);
});

test('estimativa de vacina pelo PEC: doses acumuladas de janeiro ao fim do quadrimestre sobre a população-alvo', async () => {
  await import('../painel/js/estadual-regras.js');
  const R = globalThis.ESTADUAL_REGRAS;
  const linhas = [];
  for (let m = 1; m <= 4; m++) linhas.push({ competencia: '2026-0' + m, vacina: 'polio', faixa: 'Menos de 01 ano', dose: '3ª DOSE', n: 50 }, { competencia: '2026-0' + m, vacina: 'polio', faixa: 'Menos de 01 ano', dose: '1ª DOSE', n: 60 }, { competencia: '2026-0' + m, vacina: 'polio', faixa: '01 ano', dose: '3ª DOSE', n: 9 });
  const e = R.estimativa('polio', linhas, '2026-Q1', 250);
  assert.equal(e.doses, 200); assert.equal(e.meses, 4); assert.equal(e.completo, true); assert.equal(e.cobertura, 80);
  assert.equal(R.estimativa('polio', linhas, '2026-Q2', 250).completo, false, 'faltam os meses de maio a agosto');
  assert.equal(R.estimativa('polio', linhas, '2025-Q1', 250), null, 'sem meses do ano');
  assert.equal(R.estimativa('polio', linhas, '2026-Q1', null).cobertura, null, 'sem população-alvo');
});

test('cobertura da eSF oficial lançada (e-Gestor) vale sobre a estimativa do PEC', () => {
  const it = R.ITENS.find((i) => i.id === 'esf');
  assert.equal(R.pontuar(it, { cobEsf: 59.6, nEsf: 23 }).pct, 0.5, '59,6% no e-Gestor dá 50%, mesmo com 23 eSF no PEC');
  assert.equal(R.pontuar(it, { cobEsf: 72 }).pct, 1);
  assert.equal(R.pontuar(it, { nEsf: 23 }).pct, 1, 'sem lançamento, estima pela composição');
  assert.equal(R.POP, 98365);
});
