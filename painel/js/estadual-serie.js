// Série histórica dos indicadores estaduais (IGM SUS Paulista): mês, quadrimestre e ano.
// Só acompanhamento: a nota do IGM continua calculada pelos períodos oficiais de cada parcela (estadual-calculo.js).
// Períodos: 'AAAA-MM' (mês), 'AAAA-Qn' (quadrimestre) e 'AAAA' (ano).
(function (raiz) {
  const MESES = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ];
  const ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESES_Q = { 1: 'janeiro a abril', 2: 'maio a agosto', 3: 'setembro a dezembro' };
  const p2 = (n) => String(n).padStart(2, '0');
  const tipoDe = (p) => (/^\d{4}-Q[1-3]$/.test(p) ? 'q' : /^\d{4}-\d{2}$/.test(p) ? 'm' : /^\d{4}$/.test(p) ? 'a' : null);
  // Nome por extenso, sem siglas: "3º quadrimestre de 2025 (setembro a dezembro)", "maio de 2026", "2026".
  function nome(p) {
    const t = tipoDe(p);
    if (t === 'q') return p[6] + 'º quadrimestre de ' + p.slice(0, 4) + ' (' + MESES_Q[p[6]] + ')';
    if (t === 'm') return MESES[Number(p.slice(5)) - 1] + ' de ' + p.slice(0, 4);
    return String(p);
  }
  // Nome curto, para eixo de gráfico e cabeçalho de tabela.
  function curto(p) {
    const t = tipoDe(p);
    if (t === 'q') return p[6] + 'º quad. ' + p.slice(0, 4);
    if (t === 'm') return ABREV[Number(p.slice(5)) - 1] + '/' + p.slice(2, 4);
    return String(p);
  }
  // Períodos entre dois meses ('AAAA-MM'), na granularidade pedida. Quadrimestre e ano entram se tocarem o intervalo.
  function periodos(de, ate, gran) {
    if (tipoDe(de) !== 'm' || tipoDe(ate) !== 'm' || de > ate) return [];
    const l = [];
    let a = Number(de.slice(0, 4)),
      m = Number(de.slice(5));
    const fa = Number(ate.slice(0, 4)),
      fm = Number(ate.slice(5));
    while (a < fa || (a === fa && m <= fm)) {
      const p = gran === 'm' ? a + '-' + p2(m) : gran === 'q' ? a + '-Q' + Math.ceil(m / 4) : String(a);
      if (l[l.length - 1] !== p) l.push(p);
      if (++m > 12) ((m = 1), a++);
    }
    return l;
  }
  const mesesDe = (p) => {
    const a = p.slice(0, 4),
      t = tipoDe(p);
    if (t === 'q') return [1, 2, 3, 4].map((i) => a + '-' + p2((Number(p[6]) - 1) * 4 + i));
    if (t === 'a') return MESES.map((_, i) => a + '-' + p2(i + 1));
    return [];
  };
  // un: '%' percentual, 'taxa' por mil nascidos vivos, 'n' contagem, 'sn' realizado ou não.
  // agreg: como juntar meses em quadrimestre e ano. 'razao' soma numeradores e denominadores; 'media' tira a média; 'soma' soma.
  // semQuad: os lançamentos por quadrimestre desse item guardam o valor do ano ou da janela usada na nota, não o do quadrimestre.
  const vac = (id, nomeV, curtoV, alvo) => ({
    id,
    nome: nomeV,
    curto: curtoV,
    un: '%',
    agreg: 'razao',
    fator: 100,
    gran: ['m', 'q', 'a'],
    num: 'Doses aplicadas no período',
    den: 'População-alvo do período',
    pec: alvo,
    meta: 95,
  });
  const INDICADORES = [
    vac('polio', 'Cobertura vacinal: poliomielite (< 1 ano)', 'Poliomielite', 'alvo_menor1'),
    vac('penta', 'Cobertura vacinal: pentavalente (< 1 ano)', 'Pentavalente', 'alvo_menor1'),
    vac('pneumo', 'Cobertura vacinal: pneumocócica (< 1 ano)', 'Pneumocócica', 'alvo_menor1'),
    vac('triplice', 'Cobertura vacinal: tríplice viral D1 (1 ano)', 'Tríplice viral D1', 'alvo_1ano'),
    { id: 'esf_cobertura', nome: 'Cobertura de eSF', curto: 'eSF', un: '%', agreg: 'media', gran: ['m', 'q', 'a'], meta: 70 },
    {
      id: 'internacoes',
      nome: 'Internações por causas sensíveis à APS',
      curto: 'Internações sensíveis',
      un: '%',
      agreg: 'razao',
      fator: 100,
      gran: ['m', 'q', 'a'],
      num: 'Internações por causas sensíveis à APS',
      den: 'Total de internações (denominador do indicador)',
      melhor: 'menor',
    },
    {
      id: 'sifilis',
      nome: 'Gestantes com sífilis tratadas adequadamente',
      curto: 'Sífilis tratada',
      un: '%',
      agreg: 'razao',
      fator: 100,
      gran: ['m', 'q', 'a'],
      num: 'Gestantes com sífilis tratadas adequadamente',
      den: 'Gestantes com sífilis',
      meta: 90,
    },
    {
      id: 'hpv_fem',
      nome: 'Cobertura de HPV feminino (9 a 14 anos)',
      curto: 'HPV feminino',
      meta: 90,
      un: '%',
      agreg: null,
      gran: ['a'],
      semQuad: true,
    },
    {
      id: 'hpv_masc',
      nome: 'Cobertura de HPV masculino (9 a 14 anos)',
      curto: 'HPV masculino',
      meta: 90,
      un: '%',
      agreg: null,
      gran: ['a'],
      semQuad: true,
    },
    { id: 'liraa', nome: 'LIRAa: levantamentos realizados', curto: 'LIRAa', un: 'sn', agreg: 'soma', gran: ['q', 'a'] },
    {
      id: 'mortalidade',
      nome: 'Mortalidade infantil',
      curto: 'Mortalidade infantil',
      un: 'taxa',
      agreg: 'razao',
      fator: 1000,
      gran: ['m', 'q', 'a'],
      num: 'Óbitos de menores de 1 ano',
      den: 'Nascidos vivos',
      semQuad: true,
      melhor: 'menor',
    },
    {
      id: 'obito_materno',
      nome: 'Óbitos maternos',
      curto: 'Óbitos maternos',
      un: 'n',
      agreg: 'soma',
      gran: ['m', 'q', 'a'],
      semQuad: true,
      zero: true,
    },
    // Contagem de óbitos de menores de 1 ano: funciona sem os nascidos vivos. Não tem meta: serve para ver o volume e a tendência.
    {
      id: 'obitos_infantis',
      nome: 'Óbitos infantis (menores de 1 ano)',
      curto: 'Óbitos infantis',
      un: 'n',
      agreg: 'soma',
      gran: ['m', 'q', 'a'],
    },
  ];
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  // Índice dos lançamentos vigentes: 'item|período' -> lançamento.
  function indexar(vigentes) {
    const m = new Map();
    for (const l of vigentes || []) m.set(l.item + '|' + l.periodo, l);
    return m;
  }
  // Doses do PEC no mês, pela mesma definição de dose e faixa etária da estimativa da nota.
  function dosesPec(ind, mes, ctx) {
    const d = ctx && ctx.DEF && ctx.DEF[ind.id];
    if (!d || !ctx.vac) return null;
    let n = 0,
      tem = false;
    for (const l of ctx.vac) {
      if (l.competencia !== mes) continue;
      tem = true;
      if (l.vacina === ind.id && d.faixas.includes(l.faixa) && d.dose.test(l.dose)) n += l.n;
    }
    return tem ? n : null;
  }
  // População-alvo lançada para o ano (o lançamento mais recente do ano), dividida por 12 para o mês.
  function alvoMes(ind, mes, ctx) {
    if (!ind.pec || !ctx || !ctx.vigentes) return null;
    const ano = mes.slice(0, 4);
    const l = ctx.vigentes
      .filter((x) => x.item === ind.pec && x.periodo.startsWith(ano) && num(x.valor) && x.valor > 0)
      .sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
    return l ? l.valor / 12 : null;
  }
  // Valor de um mês: o lançamento; sem ele, nas vacinas, a estimativa pelas doses do PEC.
  function doMes(ind, mes, ctx) {
    const l = ctx.mapa.get(ind.id + '|' + mes);
    if (l && num(l.valor))
      return {
        valor: l.valor,
        num: num(l.numerador) ? l.numerador : null,
        den: num(l.denominador) ? l.denominador : null,
        origem: 'lancado',
        refs: l.obs ? [l.obs] : [],
      };
    const doses = dosesPec(ind, mes, ctx);
    if (doses === null) return null;
    const alvo = alvoMes(ind, mes, ctx);
    return { valor: alvo ? (doses / alvo) * 100 : null, num: doses, den: alvo, origem: 'pec' };
  }
  // Junta períodos-filhos (meses, ou quadrimestres) conforme a regra do indicador. Devolve null se não houver como.
  function juntar(ind, filhos, esperados) {
    const ok = filhos.filter(Boolean);
    if (!ok.length || !ind.agreg) return null;
    const base = {
      n: ok.length,
      esperados,
      origem: ok.length < esperados ? 'parcial' : 'calculado',
      pec: ok.some((f) => f.origem === 'pec' || f.pec),
      // Referências (campo de observação) dos valores que entraram na conta, sem repetir.
      refs: [...new Set(ok.flatMap((f) => f.refs || []))],
    };
    if (ind.agreg === 'razao') {
      if (!ok.every((f) => num(f.num) && num(f.den))) return null;
      const n = ok.reduce((t, f) => t + f.num, 0),
        d = ok.reduce((t, f) => t + f.den, 0);
      return d > 0 ? { ...base, valor: (n / d) * ind.fator, num: n, den: d } : null;
    }
    if (!ok.every((f) => num(f.valor))) return null;
    const soma = ok.reduce((t, f) => t + f.valor, 0);
    return { ...base, valor: ind.agreg === 'media' ? soma / ok.length : soma, num: null, den: null };
  }
  // Valor do indicador no período. ctx = { mapa, vigentes, vac, DEF }.
  // origem: 'lancado' (valor lançado para o período), 'calculado' (de todos os meses), 'parcial' (faltam meses), 'pec' (estimativa).
  function valor(ind, per, ctx) {
    const t = tipoDe(per);
    if (!t || !ind.gran.includes(t)) return null;
    if (t === 'm') return doMes(ind, per, ctx);
    if (!(t === 'q' && ind.semQuad)) {
      const l = ctx.mapa.get(ind.id + '|' + per);
      if (l && num(l.valor))
        return {
          valor: l.valor,
          num: num(l.numerador) ? l.numerador : null,
          den: num(l.denominador) ? l.denominador : null,
          origem: 'lancado',
          refs: l.obs ? [l.obs] : [],
        };
    }
    const meses = mesesDe(per);
    const dosMeses = ind.gran.includes('m')
      ? juntar(
          ind,
          meses.map((m) => doMes(ind, m, ctx)),
          meses.length,
        )
      : null;
    if (dosMeses || t === 'q') return dosMeses;
    // Ano sem meses: tenta os três quadrimestres.
    return juntar(
      ind,
      [1, 2, 3].map((q) => valor(ind, per + '-Q' + q, ctx)),
      3,
    );
  }
  // Referências dos valores de um indicador no intervalo: [{ texto, de, ate, n }], na ordem em que aparecem.
  function referencias(av) {
    const m = new Map();
    for (const x of av) {
      if (!x.c || !num(x.c.valor)) continue;
      for (const t of x.c.refs || []) {
        const r = m.get(t) || { texto: t, de: x.periodo, ate: x.periodo, n: 0 };
        r.ate = x.periodo;
        r.n++;
        m.set(t, r);
      }
    }
    return [...m.values()];
  }
  // Tabela da série: uma linha por período, uma célula por indicador.
  function serie(inds, pers, ctx) {
    return pers.map((p) => ({ periodo: p, celulas: inds.map((i) => valor(i, p, ctx)) }));
  }
  const fmt = (v, c) => v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c });
  // Texto do valor, com a unidade do indicador.
  function texto(ind, c) {
    if (!c || !num(c.valor)) return c && c.origem === 'pec' && num(c.num) ? fmt(c.num, 0) + ' doses' : '—';
    if (ind.un === '%') return fmt(c.valor, 1) + '%';
    if (ind.un === 'taxa') return fmt(c.valor, 2) + ' por mil';
    if (ind.un === 'sn')
      return c.origem === 'lancado' && c.esperados == null ? (c.valor ? 'realizado' : 'não realizado') : fmt(c.valor, 0) + ' realizado(s)';
    return fmt(c.valor, 0);
  }
  const ORIGEM = {
    lancado: 'valor lançado para o período',
    calculado: 'calculado dos meses do período',
    parcial: 'parcial: faltam meses do período',
    pec: 'estimativa pelas doses do PEC (não oficial)',
  };
  function origem(c) {
    if (!c) return 'sem dado';
    if (c.origem === 'parcial')
      return 'parcial: ' + c.n + ' de ' + c.esperados + ' períodos com dado' + (c.pec ? '; inclui estimativa do PEC' : '');
    if (c.origem === 'calculado' && c.pec) return 'calculado dos meses; inclui estimativa do PEC (não oficial)';
    return ORIGEM[c.origem] || '';
  }
  // Referência do indicador no período: a meta fixa da regra ou, nas internações, a média estadual do último quadrimestre lançado
  // até aquele período. Mortalidade infantil não tem referência aqui (a regra usa quartis entre municípios).
  function referencia(ind, per, ctx) {
    if (num(ind.meta)) return { v: ind.meta, rot: 'meta de ' + ind.meta + '%' };
    if (ind.id !== 'internacoes' || !ctx || !ctx.vigentes) return null;
    const t = tipoDe(per),
      a = per.slice(0, 4);
    const ate = t === 'q' ? per : t === 'm' ? a + '-Q' + Math.ceil(Number(per.slice(5)) / 4) : a + '-Q3';
    const l = ctx.vigentes
      .filter((x) => x.item === ind.id && tipoDe(x.periodo) === 'q' && num(x.mediana) && x.periodo <= ate)
      .sort((x, y) => y.periodo.localeCompare(x.periodo))[0];
    return l ? { v: l.mediana, rot: 'média estadual do ' + curto(l.periodo) } : null;
  }
  // Situação: 'ok' (na meta), 'atencao' (na meta, mas a até 2% dela ou piorando há três períodos seguidos), 'fora' ou null (sem como avaliar).
  // ants = valores dos períodos anteriores com dado, do mais antigo para o mais recente.
  const PERTO = 0.02;
  function situacao(ind, c, ref, ants) {
    if (!c || !num(c.valor)) return null;
    const v = c.valor;
    if (ind.un === 'sn') return c.esperados ? null : v ? 'ok' : 'fora';
    if (ind.un === 'n') return ind.zero ? (v > 0 ? 'fora' : 'ok') : null;
    if (!ref) return null;
    const menor = ind.melhor === 'menor';
    if (!(menor ? v < ref.v : v >= ref.v)) return 'fora';
    const u = (ants || []).slice(-3).concat(v);
    const piora = u.length === 4 && u.every((x, i) => i === 0 || (menor ? x > u[i - 1] : x < u[i - 1]));
    return Math.abs(v - ref.v) <= Math.abs(ref.v) * PERTO || piora ? 'atencao' : 'ok';
  }
  // Série de um indicador com referência e situação em cada período: [{ periodo, c, ref, sit }].
  function avaliada(ind, pers, ctx) {
    const ants = [];
    return pers.map((p) => {
      const c = valor(ind, p, ctx),
        ref = referencia(ind, p, ctx),
        sit = situacao(ind, c, ref, ants);
      if (c && num(c.valor)) ants.push(c.valor);
      return { periodo: p, c, ref, sit };
    });
  }
  // Onde obter o dado de cada indicador, para os links da tela. Só endereços públicos conferidos.
  const F = {
    igm: { rot: 'Painel do IGM SUS Paulista (SES-SP)', url: 'https://nies.saude.sp.gov.br/ses/indicadores-igm-sus-paulista-atual' },
    vac: { rot: 'Painéis de vacinação (Ministério da Saúde)', url: 'https://www.gov.br/saude/pt-br/vacinacao/paineis-de-vacinacao' },
    esf: { rot: 'Histórico de cobertura da APS (e-Gestor APS)', url: 'https://relatorioaps.saude.gov.br/cobertura/aps' },
    sih: { rot: 'Tabnet do DATASUS (internações do SIH/SUS)', url: 'https://datasus.saude.gov.br/informacoes-de-saude-tabnet/' },
    sif: { rot: 'Indicadores de sífilis nos municípios (Ministério da Saúde)', url: 'https://indicadoressifilis.aids.gov.br/' },
    inf: {
      rot: 'Painel da mortalidade infantil e fetal (Ministério da Saúde)',
      url: 'https://svs.aids.gov.br/daent/centrais-de-conteudos/paineis-de-monitoramento/mortalidade/infantil-e-fetal/',
    },
    nv: {
      rot: 'Painel de nascidos vivos (Ministério da Saúde)',
      url: 'https://svs.aids.gov.br/daent/centrais-de-conteudos/paineis-de-monitoramento/natalidade/nascidos-vivos/',
    },
    mat: {
      rot: 'Painel da mortalidade materna (Ministério da Saúde)',
      url: 'https://svs.aids.gov.br/daent/centrais-de-conteudos/paineis-de-monitoramento/mortalidade/materna/',
    },
  };
  const FONTES = {
    polio: [F.igm, F.vac],
    penta: [F.igm, F.vac],
    pneumo: [F.igm, F.vac],
    triplice: [F.igm, F.vac],
    esf_cobertura: [F.igm, F.esf],
    internacoes: [F.igm, F.sih],
    sifilis: [F.igm, F.sif],
    hpv_fem: [F.igm, F.vac],
    hpv_masc: [F.igm, F.vac],
    liraa: [F.igm],
    mortalidade: [F.igm, F.inf, F.nv],
    obito_materno: [F.igm, F.mat],
    obitos_infantis: [F.inf],
  };
  const fontes = (id) => FONTES[id] || [];

  // ---- Projeções (estimativas do Painel; não entram na nota) ----
  // Completa os meses sem dado de um ano com a média do mesmo mês nos anos anteriores (até três).
  // atual e anteriores: listas de 12 valores, null onde não há dado. Faixa: os meses que faltam repetindo o menor e o maior
  // total desses anos. Devolve null se algum mês que falta não tiver histórico.
  function completar(atual, anteriores) {
    const faltam = [],
      tem = [];
    atual.forEach((v, i) => (num(v) ? tem : faltam).push(i));
    const obs = tem.reduce((t, i) => t + atual[i], 0);
    if (!faltam.length) return { obs, nObs: 12, faltam, central: obs, min: obs, max: obs, base: 0 };
    let est = 0;
    for (const i of faltam) {
      const vs = anteriores.map((a) => a[i]).filter(num);
      if (!vs.length) return null;
      est += vs.reduce((t, v) => t + v, 0) / vs.length;
    }
    const totais = anteriores.filter((a) => faltam.every((i) => num(a[i]))).map((a) => faltam.reduce((t, i) => t + a[i], 0));
    return {
      obs,
      nObs: tem.length,
      faltam,
      central: obs + est,
      min: obs + (totais.length ? Math.min(...totais) : est),
      max: obs + (totais.length ? Math.max(...totais) : est),
      base: totais.length,
    };
  }
  // Componentes mensais de um ano: numerador, denominador e valor de cada mês (null onde falta).
  // Na mortalidade infantil, o numerador usa também a contagem de óbitos infantis, que costuma estar mais adiantada que os nascidos vivos.
  function doAno(ind, ano, ctx) {
    const ms = mesesDe(String(ano)).map((m) => doMes(ind, m, ctx));
    const nums = ms.map((c) => (c && num(c.num) ? c.num : null));
    if (ind.id === 'mortalidade') {
      const ob = INDICADORES.find((i) => i.id === 'obitos_infantis');
      mesesDe(String(ano)).forEach((m, i) => {
        const c = doMes(ob, m, ctx);
        if (nums[i] === null && c && num(c.valor)) nums[i] = c.valor;
      });
    }
    return { nums, dens: ms.map((c) => (c && num(c.den) ? c.den : null)), vals: ms.map((c) => (c && num(c.valor) ? c.valor : null)) };
  }
  const ultimoMes = (l) => l.reduce((u, v, i) => (num(v) ? i : u), -1);
  // Projeção do fechamento do ano de um indicador com leitura mensal. Devolve null se não houver como projetar.
  // { valor, min, max, fechado, ate (índice do último mês com dado), faltam (meses estimados), num, den, metodo }
  function projecaoAno(ind, ano, ctx) {
    if (!ind.gran.includes('m') || !ind.agreg || ind.zero || ind.un === 'sn') return null;
    ano = Number(ano);
    const at = doAno(ind, ano, ctx),
      ants = [1, 2, 3].map((k) => doAno(ind, ano - k, ctx));
    if (ind.agreg === 'media') {
      const u = ultimoMes(at.vals);
      if (u < 0) return null;
      const cheios = at.vals.map((v) => (num(v) ? v : at.vals[u]));
      const faltam = at.vals.map((v, i) => (num(v) ? -1 : i)).filter((i) => i >= 0);
      const v = cheios.reduce((t, x) => t + x, 0) / 12;
      return { valor: v, min: v, max: v, fechado: !faltam.length, ate: u, faltam, metodo: 'ultimo' };
    }
    if (ind.agreg === 'soma') {
      if (ultimoMes(at.vals) < 0) return null;
      const p = completar(
        at.vals,
        ants.map((a) => a.vals),
      );
      return (
        p && {
          valor: p.central,
          min: p.min,
          max: p.max,
          fechado: !p.faltam.length,
          ate: ultimoMes(at.vals),
          faltam: p.faltam,
          metodo: 'media',
        }
      );
    }
    if (ultimoMes(at.nums) < 0 || ultimoMes(at.dens) < 0) return null;
    const n = completar(
        at.nums,
        ants.map((a) => a.nums),
      ),
      d = completar(
        at.dens,
        ants.map((a) => a.dens),
      );
    if (!n || !d || !(d.central > 0) || !(d.min > 0)) return null;
    return {
      valor: (n.central / d.central) * ind.fator,
      min: (n.min / d.max) * ind.fator,
      max: (n.max / d.min) * ind.fator,
      fechado: !n.faltam.length && !d.faltam.length,
      ate: Math.min(ultimoMes(at.nums), ultimoMes(at.dens)),
      faltam: [...new Set(n.faltam.concat(d.faltam))].sort((a, b) => a - b),
      num: n,
      den: d,
      metodo: 'media',
    };
  }
  // Janelas de três anos da mortalidade infantil, até a que termina em anoFinal. O ano incompleto entra com a projeção.
  // [{ de, ate, obitos, nascidos, taxa, min, max, estado: 'fechada' | 'preliminar' | 'projecao', margem }]
  // margem: quantos óbitos ainda cabem nos meses que faltam sem a janela igualar a taxa da janela anterior.
  function janelasMortalidade(anoFinal, ctx, anoCorrente) {
    const ind = INDICADORES.find((i) => i.id === 'mortalidade');
    anoFinal = Number(anoFinal);
    anoCorrente = Number(anoCorrente || anoFinal);
    const anos = new Map();
    const doA = (a) => {
      if (!anos.has(a)) {
        const p = projecaoAno(ind, a, ctx);
        anos.set(a, p && p.num && p.den ? p : null);
      }
      return anos.get(a);
    };
    const l = [];
    for (let fim = anoFinal; fim >= anoFinal - 6; fim--) {
      const ps = [fim - 2, fim - 1, fim].map(doA);
      if (ps.some((p) => !p)) continue;
      const soma = (k, c) => ps.reduce((t, p) => t + p[k][c], 0);
      const ob = soma('num', 'central'),
        nv = soma('den', 'central');
      l.unshift({
        de: fim - 2,
        ate: fim,
        obitos: ob,
        nascidos: nv,
        obitosObs: soma('num', 'obs'),
        taxa: (ob / nv) * ind.fator,
        min: (soma('num', 'min') / soma('den', 'max')) * ind.fator,
        max: (soma('num', 'max') / soma('den', 'min')) * ind.fator,
        estado: ps.some((p) => !p.fechado) ? 'projecao' : fim >= anoCorrente - 1 ? 'preliminar' : 'fechada',
        faltamObitos: ps[2].num.faltam,
        margem: null,
      });
    }
    l.forEach((j, i) => {
      const ant = l[i - 1];
      if (!ant || ant.ate !== j.ate - 1) return;
      j.anterior = ant.taxa;
      if (j.estado === 'projecao' && j.faltamObitos.length) {
        const limite = (ant.taxa * j.nascidos) / ind.fator - j.obitosObs;
        j.margem = Math.max(0, Math.ceil(limite) - 1);
      }
    });
    return l;
  }
  // Último ano com algum lançamento mensal.
  function ultimoAno(vigentes) {
    return (vigentes || []).reduce(
      (u, l) => (tipoDe(l.periodo) === 'm' && Number(l.periodo.slice(0, 4)) > u ? Number(l.periodo.slice(0, 4)) : u),
      0,
    );
  }
  const API = {
    INDICADORES,
    MESES,
    MESES_Q,
    tipoDe,
    nome,
    curto,
    periodos,
    mesesDe,
    indexar,
    valor,
    serie,
    texto,
    origem,
    referencia,
    situacao,
    avaliada,
    referencias,
    fontes,
    completar,
    projecaoAno,
    janelasMortalidade,
    ultimoAno,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else raiz.ESTADUAL_SERIE = API;
})(typeof window !== 'undefined' ? window : globalThis);
