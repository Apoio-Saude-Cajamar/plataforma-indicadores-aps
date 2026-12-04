// Regras da NT nº 8/2026-DEAPS/SAPS/MS no cálculo do Painel (relatório, Indicadores e página pública):
// - C2 e C3 contam só pelo desfecho; mês sem desfecho fica sem resultado (fora da média);
// - com vários meses, o resultado de um indicador federal é a média dos resultados mensais (item 4.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {}, esc: (s) => String(s) };
vm.createContext(ctx);
vm.runInContext(
  readFileSync(new URL('../painel/js/federal-calculo.js', import.meta.url), 'utf8') +
    ';globalThis.F = { agregar, resultado, acompanhamento, obsResultado, linhasDe, setDados: (d) => (dados = d) };var dados = {};',
  ctx,
);
const { agregar, resultado, acompanhamento, obsResultado, linhasDe, setDados } = ctx.F;
const c3 = (e, recorte, den, pts, comp) => ({ codigo: 'C3', recorte, unidade: 'U', equipe: e, denominador: den, somaPontos: pts, _comp: comp });
const perto = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' ≠ ' + b);

test('C3 no mês usa só o desfecho; a situação vira acompanhamento', () => {
  const g = agregar([c3('A', 'situacao', 38, 1227), c3('A', 'desfecho', 6, 420)], (l) => l.equipe).get('C3|A');
  assert.equal(g.den, 6);
  assert.equal(resultado(g, 'pontos'), 70);
  perto(acompanhamento(g, 'pontos'), 1227 / 38);
});

test('C3 sem desfecho no mês: sem resultado (fora da apuração), com acompanhamento', () => {
  const g = agregar([c3('A', 'situacao', 38, 1227)], (l) => l.equipe).get('C3|A');
  assert.equal(resultado(g, 'pontos'), null);
  perto(acompanhamento(g, 'pontos'), 1227 / 38);
  assert.match(obsResultado(g, 'pontos'), /fora da apuração/);
});

test('C3 no município: soma só as equipes com desfecho', () => {
  const ls = [c3('A', 'situacao', 38, 1227), c3('A', 'desfecho', 6, 420), c3('B', 'situacao', 10, 500)];
  assert.equal(agregar(ls, () => 'M').get('C3|M').den, 6);
  assert.equal(resultado(agregar(ls, (l) => l.equipe).get('C3|B'), 'pontos'), null);
});

test('Quadrimestre: média dos meses; C3 só nos meses com desfecho (Quadro 1 da NT)', () => {
  const ls = [
    c3('A', 'desfecho', 4, 320, '2026-09'), // 80
    c3('A', 'situacao', 30, 900, '2026-10'), // sem desfecho: fora
    c3('A', 'desfecho', 2, 170, '2026-11'), // 85
  ];
  const g = agregar(ls, () => 'M').get('C3|M');
  perto(resultado(g, 'pontos'), 82.5); // média de 80 e 85, não (320 + 170) / 6 = 81,7
  assert.match(obsResultado(g, 'pontos'), /média de 2 meses com quem fechou o ciclo/);
});

test('C1: média dos quatro meses do exemplo do Quadro 1 da NT (44,34%)', () => {
  const meses = { '2026-01': 42.62, '2026-02': 40.87, '2026-03': 41.9, '2026-04': 51.98 };
  const d = {};
  // Denominadores diferentes por mês: a soma de numeradores e denominadores daria outro valor (46,89%).
  const den = { '2026-01': 1000, '2026-02': 1000, '2026-03': 1000, '2026-04': 3000 };
  for (const [c, v] of Object.entries(meses)) d[c] = [{ codigo: 'C1', unidade: 'U', equipe: 'A', numerador: (v * den[c]) / 100, denominador: den[c] }];
  setDados(d);
  const g = agregar(linhasDe('C1', Object.keys(meses), ''), () => 'M').get('C1|M');
  perto(resultado(g, 'percentual'), 44.34);
});

test('Indicador municipal (não federal) continua somando os meses', () => {
  setDados({
    '2026-10': [{ codigo: 'Q14.2.1', unidade: 'U', equipe: 'A', numerador: 10, denominador: 100 }],
    '2026-11': [{ codigo: 'Q14.2.1', unidade: 'U', equipe: 'A', numerador: 30, denominador: 100 }],
  });
  const g = agregar(linhasDe('Q14.2.1', ['2026-10', '2026-11'], ''), () => 'M').get('Q14.2.1|M');
  assert.equal(resultado(g, 'percentual'), 20);
});

test('C3 sem nenhuma linha de desfecho no mês: aguardando a leitura de quem fecha o ciclo (sem nota, sem conceito)', () => {
  setDados({ '2026-10': [c3('A', 'situacao', 30, 900)] });
  const g = agregar(linhasDe('C3', ['2026-10'], ''), (l) => l.equipe).get('C3|A');
  assert.equal(resultado(g, 'pontos'), null);
  assert.match(obsResultado(g, 'pontos'), /aguardando a leitura/);
  setDados({ '2026-10': [c3('A', 'situacao', 30, 900), c3('B', 'desfecho', 2, 160)] });
  const g2 = agregar(linhasDe('C3', ['2026-10'], ''), (l) => l.equipe).get('C3|A');
  assert.match(obsResultado(g2, 'pontos'), /fora da apuração/);
});
