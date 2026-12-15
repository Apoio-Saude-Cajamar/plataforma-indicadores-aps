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
  assert.equal(R.sifilis(90).pct, 1); assert.equal(R.sifilis(89.9).pct, 1); assert.match(R.sifilis(89.9).motivo, /100% a todos/);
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
test('vacina: com a mediana estadual na meta ou acima, só vale manter a meta', () => {
  assert.equal(R.vacina(96, 90, 99, 95).pct, 1); assert.equal(R.vacina(94, 90, 99, 95).pct, 0);
});
test('eSF pelo percentual oficial e HPV em duas metades', () => {
  assert.equal(R.esfPct(77.3).pct, 1); assert.equal(R.esfPct(59.6).pct, 0.5); assert.equal(R.esfPct(20).pct, 0.25); assert.equal(R.esfPct(10).pct, 0);
  assert.equal(R.pontuar(R.ITENS.find(i => i.tipo === 'esf'), { cobertura: 53.9, nEsf: 23 }, 100000).pct, 0.5);
  assert.deepEqual(R.ITENS.filter(i => /^hpv/.test(i.id)).map(i => i.peso), [0.4, 0.4]);
});

test('série histórica: períodos, nomes e agregação de meses em quadrimestre e ano', async () => {
  await import('../painel/js/estadual-serie.js');
  const S = globalThis.ESTADUAL_SERIE, R = globalThis.ESTADUAL_REGRAS;
  assert.equal(S.nome('2025-Q3'), '3º quadrimestre de 2025 (setembro a dezembro)');
  assert.equal(S.nome('2026-05'), 'maio de 2026'); assert.equal(S.nome('2026'), '2026');
  assert.deepEqual(S.periodos('2025-11', '2026-02', 'm'), ['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.deepEqual(S.periodos('2025-11', '2026-02', 'q'), ['2025-Q3', '2026-Q1']);
  assert.deepEqual(S.periodos('2025-11', '2026-02', 'a'), ['2025', '2026']);
  assert.deepEqual(S.periodos('2026-02', '2025-11', 'm'), []);
  const ind = (id) => S.INDICADORES.find((i) => i.id === id);
  const L = (item, periodo, valor, numerador = null, denominador = null) => ({ item, periodo, valor, numerador, denominador });
  const vig = [
    L('sifilis', '2026-01', 50, 1, 2), L('sifilis', '2026-02', 100, 3, 3), L('sifilis', '2026-03', 100, 2, 2), L('sifilis', '2026-04', 75, 3, 4),
    L('esf_cobertura', '2026-01', 60), L('esf_cobertura', '2026-02', 62),
    L('esf_cobertura', '2026-Q2', 77.3),
    L('mortalidade', '2026-Q1', 13.35), L('mortalidade', '2026-01', 0, 0, 100), L('mortalidade', '2026-02', 10, 1, 100),
    L('obito_materno', '2026-Q1', 0), L('obito_materno', '2026-07', 1),
    L('internacoes', '2026-01', 11), L('internacoes', '2026-02', 12),
    L('hpv_fem', '2025', 98.02), L('hpv_fem', '2026-Q1', 91),
    L('liraa', '2026-Q1', 1), L('liraa', '2026-Q2', 1), L('liraa', '2026-Q3', 0),
    L('alvo_menor1', '2026-Q1', 1200),
  ];
  const vac = [1, 2, 3, 4].map((m) => ({ competencia: '2026-0' + m, vacina: 'polio', faixa: 'Menos de 01 ano', dose: '3ª DOSE', n: 95 }));
  const ctx = { mapa: S.indexar(vig), vigentes: vig, vac, DEF: R.DEF };
  // razão: soma numeradores e denominadores (9 de 11), não a média dos percentuais
  const sq = S.valor(ind('sifilis'), '2026-Q1', ctx);
  assert.equal(sq.origem, 'calculado'); assert.equal(sq.num, 9); assert.equal(sq.den, 11); assert.ok(Math.abs(sq.valor - 81.8181) < 0.01);
  assert.equal(S.valor(ind('sifilis'), '2026', ctx).origem, 'parcial');
  // média: quadrimestre incompleto fica parcial; lançamento do próprio quadrimestre prevalece
  const eq = S.valor(ind('esf_cobertura'), '2026-Q1', ctx);
  assert.equal(eq.origem, 'parcial'); assert.equal(eq.valor, 61); assert.equal(eq.n, 2); assert.equal(eq.esperados, 4);
  assert.equal(S.valor(ind('esf_cobertura'), '2026-Q2', ctx).origem, 'lancado');
  // percentual sem numerador e denominador não é recalculado
  assert.equal(S.valor(ind('internacoes'), '2026-Q1', ctx), null);
  // itens anuais: o lançamento do quadrimestre guarda o valor da janela usada na nota e fica fora da série
  const mq = S.valor(ind('mortalidade'), '2026-Q1', ctx);
  assert.equal(mq.origem, 'parcial'); assert.equal(mq.valor, 5);
  assert.equal(S.valor(ind('obito_materno'), '2026-Q1', ctx), null);
  assert.equal(S.valor(ind('obito_materno'), '2026-07', ctx).valor, 1);
  assert.equal(S.valor(ind('hpv_fem'), '2025', ctx).valor, 98.02); assert.equal(S.valor(ind('hpv_fem'), '2026', ctx), null);
  assert.equal(S.valor(ind('hpv_fem'), '2026-01', ctx), null, 'HPV não tem leitura mensal');
  // LIRAa: o ano soma os quadrimestres realizados
  const la = S.valor(ind('liraa'), '2026', ctx);
  assert.equal(la.valor, 2); assert.equal(la.origem, 'calculado'); assert.equal(S.texto(ind('liraa'), S.valor(ind('liraa'), '2026-Q1', ctx)), 'realizado');
  // vacina sem lançamento: estimativa do PEC com a população-alvo proporcional ao período (1.200 no ano = 100 por mês)
  const pm = S.valor(ind('polio'), '2026-02', ctx);
  assert.equal(pm.origem, 'pec'); assert.equal(pm.valor, 95);
  const pq = S.valor(ind('polio'), '2026-Q1', ctx);
  assert.equal(pq.valor, 95); assert.equal(pq.pec, true); assert.match(S.origem(pq), /estimativa do PEC/);
  assert.equal(S.valor(ind('polio'), '2025-Q1', ctx), null);
});

test('série histórica: referência e situação (na meta, atenção, fora)', async () => {
  await import('../painel/js/estadual-serie.js');
  const S = globalThis.ESTADUAL_SERIE;
  const ind = (id) => S.INDICADORES.find((i) => i.id === id);
  const c = (valor) => ({ valor, origem: 'lancado' });
  const meta95 = S.referencia(ind('polio'), '2026-03', {});
  assert.equal(meta95.v, 95);
  assert.equal(S.situacao(ind('polio'), c(99), meta95, []), 'ok');
  assert.equal(S.situacao(ind('polio'), c(96), meta95, []), 'atencao', 'a até 2% da meta');
  assert.equal(S.situacao(ind('polio'), c(94.9), meta95, []), 'fora');
  assert.equal(S.situacao(ind('polio'), c(99), meta95, [102, 101, 100]), 'atencao', 'três quedas seguidas');
  assert.equal(S.situacao(ind('polio'), c(99), meta95, [102, 98, 100]), 'ok');
  // internações: quanto menor, melhor; referência é a média estadual do último quadrimestre lançado até o período
  const vig = [{ item: 'internacoes', periodo: '2026-Q1', valor: 10.4, mediana: 14.73 }, { item: 'internacoes', periodo: '2026-Q2', valor: 11.2, mediana: 15.03 }];
  const ctx = { mapa: S.indexar(vig), vigentes: vig };
  assert.equal(S.referencia(ind('internacoes'), '2026-03', ctx).v, 14.73);
  assert.equal(S.referencia(ind('internacoes'), '2026-10', ctx).v, 15.03);
  assert.equal(S.referencia(ind('internacoes'), '2025-10', ctx), null);
  const r = S.referencia(ind('internacoes'), '2026-Q2', ctx);
  assert.equal(S.situacao(ind('internacoes'), c(11.2), r, []), 'ok'); assert.equal(S.situacao(ind('internacoes'), c(15.03), r, []), 'fora');
  assert.equal(S.situacao(ind('internacoes'), c(14.9), r, []), 'atencao');
  // contagens e casos sem referência
  assert.equal(S.situacao(ind('obito_materno'), c(0), null, []), 'ok'); assert.equal(S.situacao(ind('obito_materno'), c(1), null, []), 'fora');
  assert.equal(S.situacao(ind('obitos_infantis'), c(2), null, []), null, 'contagem sem meta');
  assert.equal(S.situacao(ind('mortalidade'), c(12), S.referencia(ind('mortalidade'), '2026', ctx), []), null);
  assert.equal(S.situacao(ind('polio'), null, meta95, []), null);
  const av = S.avaliada(ind('internacoes'), ['2026-Q1', '2026-Q2', '2026-Q3'], ctx);
  assert.deepEqual(av.map((x) => x.sit), ['ok', 'ok', null]);
});

test('série histórica: referência dos valores acompanha o lançamento e os agregados', async () => {
  await import('../painel/js/estadual-serie.js');
  const S = globalThis.ESTADUAL_SERIE;
  const ind = S.INDICADORES.find((i) => i.id === 'mortalidade');
  const vig = [1, 2, 3, 4].map((m) => ({ item: 'mortalidade', periodo: '2026-0' + m, valor: 10, numerador: 1, denominador: 100, obs: m < 4 ? 'Painel do MS, 2ª prévia' : 'SINASC local' }));
  const ctx = { mapa: S.indexar(vig), vigentes: vig };
  assert.deepEqual(S.valor(ind, '2026-01', ctx).refs, ['Painel do MS, 2ª prévia']);
  assert.deepEqual(S.valor(ind, '2026-Q1', ctx).refs, ['Painel do MS, 2ª prévia', 'SINASC local']);
  const rs = S.referencias(S.avaliada(ind, ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05'], ctx));
  assert.deepEqual(rs.map((r) => [r.texto, r.de, r.ate, r.n]), [['Painel do MS, 2ª prévia', '2026-01', '2026-03', 3], ['SINASC local', '2026-04', '2026-04', 1]]);
});

test('projeções: fechamento do ano e janelas de três anos da mortalidade infantil', async () => {
  await import('../painel/js/estadual-serie.js');
  const S = globalThis.ESTADUAL_SERIE;
  const ind = (id) => S.INDICADORES.find((i) => i.id === id);
  // completar: mês que falta recebe a média do mesmo mês nos anos anteriores; faixa pelo menor e maior total
  const c = S.completar([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, null, null], [Array(12).fill(2), Array(12).fill(4), Array(12).fill(null)]);
  assert.equal(c.obs, 10); assert.equal(c.central, 16); assert.equal(c.min, 14); assert.equal(c.max, 18); assert.deepEqual(c.faltam, [10, 11]);
  assert.equal(S.completar([1, null, ...Array(10).fill(1)], [Array(12).fill(null)]), null, 'sem histórico do mês que falta');
  // três anos completos (1 óbito e 100 nascidos por mês) e o quarto até junho, com óbitos lançados até setembro
  const vig = [];
  const p2 = (n) => String(n).padStart(2, '0');
  for (const a of [2023, 2024, 2025]) for (let m = 1; m <= 12; m++) vig.push({ item: 'mortalidade', periodo: a + '-' + p2(m), valor: 10, numerador: 1, denominador: 100 });
  for (let m = 1; m <= 6; m++) vig.push({ item: 'mortalidade', periodo: '2026-' + p2(m), valor: 20, numerador: 2, denominador: 100 });
  for (let m = 7; m <= 9; m++) vig.push({ item: 'obitos_infantis', periodo: '2026-' + p2(m), valor: 0 });
  for (let m = 1; m <= 9; m++) vig.push({ item: 'esf_cobertura', periodo: '2026-' + p2(m), valor: m <= 3 ? 60 : 80 });
  const ctx = { mapa: S.indexar(vig), vigentes: vig };
  assert.equal(S.ultimoAno(vig), 2026);
  const p = S.projecaoAno(ind('mortalidade'), 2026, ctx);
  // óbitos: 12 até junho + 0 de julho a setembro + 3 estimados (outubro a dezembro); nascidos: 600 + 600 estimados
  assert.equal(p.num.central, 15); assert.equal(p.den.central, 1200); assert.equal(p.valor, 12.5); assert.equal(p.fechado, false);
  assert.equal(p.ate, 5); assert.deepEqual(p.faltam, [6, 7, 8, 9, 10, 11]);
  assert.equal(S.projecaoAno(ind('mortalidade'), 2025, ctx).fechado, true);
  // eSF: os meses que faltam repetem o último lançado
  assert.equal(S.projecaoAno(ind('esf_cobertura'), 2026, ctx).valor, 75);
  assert.equal(S.projecaoAno(ind('obito_materno'), 2026, ctx), null, 'óbito materno não se projeta');
  assert.equal(S.projecaoAno(ind('hpv_fem'), 2026, ctx), null);
  const js = S.janelasMortalidade(2026, ctx);
  assert.deepEqual(js.map((j) => [j.de, j.ate, j.estado]), [[2023, 2025, 'preliminar'], [2024, 2026, 'projecao']]);
  assert.equal(js[0].taxa, 10); assert.equal(js[1].obitos, 39); assert.equal(js[1].nascidos, 3600); assert.equal(js[1].anterior, 10);
  // limite: 10 por mil × 3.600 = 36 óbitos; já há 36 observados, então não cabe nenhum
  assert.equal(js[1].margem, 0);
  assert.ok(S.fontes('mortalidade').every((f) => f.url.startsWith('https://')));
});
