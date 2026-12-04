// C2 e C3: os recortes "situacao" e "desfecho" nunca se somam (relatório, Indicadores e página pública).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../painel/js/federal-calculo.js', import.meta.url), 'utf8') + ';globalThis.F = { agregar, resultado };', ctx);
const { agregar, resultado } = ctx.F;
const eq = (e, recorte, den, pts) => ({ codigo: 'C3', recorte, unidade: 'U', equipe: e, denominador: den, somaPontos: pts });

test('C3 por equipe usa o desfecho quando existe', () => {
  const g = agregar([eq('A', 'situacao', 38, 1227), eq('A', 'desfecho', 6, 420)], (l) => l.equipe).get('C3|A');
  assert.equal(g.den, 6);
  assert.equal(resultado(g, 'pontos'), 70);
});

test('C3 sem desfecho usa a situação', () => {
  const g = agregar([eq('A', 'situacao', 38, 1227)], (l) => l.equipe).get('C3|A');
  assert.equal(g.den, 38);
});

test('C3 no município: só o desfecho quando alguma equipe o tem (regra da página Notas)', () => {
  const ls = [eq('A', 'situacao', 38, 1227), eq('A', 'desfecho', 6, 420), eq('B', 'situacao', 10, 500)];
  assert.equal(agregar(ls, () => 'M').get('C3|M').den, 6);
  assert.equal(agregar(ls, (l) => l.equipe).get('C3|B').den, 10);
});
