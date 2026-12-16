// Cálculo do cofinanciamento federal (agregação, conceitos e faixas). Usado pela tela /indicadores e pelo relatório /relatorio.
// Usa a variável global `dados` (competência -> linhas) declarada pela página.
const GRUPOS = [
  [
    'eSF e eAP · C1 a C7 (mais acesso e cuidado ao longo da vida)',
    ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C7-A', 'C7-B', 'C7-C', 'C7-D'],
  ],
  ['Vínculo e acompanhamento territorial', ['CVAT', 'CVAT-CAD', 'CVAT-ACO']],
  ['Odontologia', ['B1', 'B2', 'B3', 'B4', 'B5', 'B6']],
  ['Equipes multiprofissionais', ['M1', 'M2']],
  ['Consultório na Rua', ['CR1', 'CR2', 'CR3', 'CR4']],
  [
    'Acompanhamento municipal (fora do cofinanciamento federal)',
    ['Q14.2.1', 'Q12.2', 'S20', 'S3', 'S4', 'VINC6A12', 'TERR-ATU', 'TERR-COMP', 'TERR-VIS', 'TERR-FA'],
  ],
];
// Indicadores municipais de retrato do mês (situação): com vários meses, vale o mês mais recente. Os indicadores federais
// não entram aqui: com vários meses, agregar() faz a média dos resultados mensais (NT nº 8/2026-DEAPS/SAPS/MS).
const NAO_SOMA_MESES = new Set(['Q12.2', 'VINC6A12', 'TERR-ATU', 'TERR-COMP', 'TERR-VIS', 'TERR-FA', 'S20', 'S3', 'S4']);
// Subitens como C7-B têm nomes que já começam por "C7 · B:"; tira o prefixo repetido (o código aparece à esquerda).
const nomeSem = (cod, n) => {
  const b = cod.split('-')[0];
  const m = String(n).match(new RegExp('^' + b + ' · (.*)$'));
  return m ? (cod === b ? n : m[1]) : n;
};
const fmt = (v, tipo) =>
  v == null || isNaN(v)
    ? '–'
    : tipo === 'percentual'
      ? v.toFixed(1).replace('.', ',') + '%'
      : tipo === 'contagem'
        ? Math.round(v).toLocaleString('pt-BR')
        : v.toFixed(2).replace('.', ',');
const mesNome = (c) => {
  const [a, m] = c.split('-');
  return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m - 1] + '/' + a;
};
// Resultado de um grupo. Vários meses (indicadores federais): média dos resultados mensais (NT nº 8/2026-DEAPS/SAPS/MS,
// item 4.1). C2 e C3 sem desfecho no mês: sem resultado (o mês fica fora da média, como no Quadro 1 da NT).
function resultado(g, tipo) {
  if (g.porMes) return mediaMeses(g.porMes.map((x) => resultado(x, tipo)));
  // Meta por equipe (Q12.2): na unidade e no município, a média por equipe, não a soma.
  if (g.vals && g.vals.length) return g.vals.reduce((t, x) => t + x, 0) / g.vals.length;
  if (g.semDesfecho) return null;
  if (g.direto !== undefined) return g.direto;
  if (tipo === 'pontos') return g.den ? g.pts / g.den : null;
  if (tipo === 'percentual') return g.den ? (100 * g.num) / g.den : null;
  if (tipo === 'razao') return g.den ? g.num / g.den : null;
  return g.val;
}
const mediaMeses = (vs) => {
  const v = vs.filter((x) => x != null && !isNaN(x));
  return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null;
};
// Valor de acompanhamento da C2/C3 pelo recorte de situação (quem está ativo no mês). Não é o resultado do Ministério.
function acompanhamento(g, tipo) {
  if (g.porMes) return mediaMeses(g.porMes.map((x) => acompanhamento(x, tipo)));
  return g.acomp ? resultado(g.acomp, tipo) : null;
}
// Meses com resultado (os que entram na média).
const mesesValidos = (g, tipo) =>
  g.porMes ? g.porMes.filter((x) => resultado(x, tipo) != null).length : resultado(g, tipo) == null ? 0 : 1;
// Indicadores com meta por equipe: o agregado é a média das equipes (e a observação conta quantas passam da meta).
const POR_EQUIPE = new Set(['Q12.2']);
const LIMITE_EQUIPE = { 'Q12.2': 4000 };
const SEM_DESFECHO = { C2: 'criança que completou 2 anos', C3: 'gestação que chegou ao 42º dia de puerpério' };
// Observação curta ao lado do resultado: mês sem desfecho (C2/C3) ou média de vários meses.
function obsResultado(g, tipo) {
  if (!g) return '';
  const cod = g.codigo,
    v = resultado(g, tipo),
    ac = acompanhamento(g, tipo),
    n = g.porMes ? g.porMes.length : 1,
    nv = mesesValidos(g, tipo);
  let t = '';
  const semLeitura = g.porMes ? g.porMes.every((x) => x.semLeitura) : g.semLeitura;
  if (v == null && SEM_DESFECHO[cod])
    t = semLeitura
      ? 'aguardando a leitura de quem fecha o ciclo no mês (' + SEM_DESFECHO[cod] + ')'
      : (n > 1 ? 'nenhum mês com ' : 'mês sem ') + SEM_DESFECHO[cod] + ': fora da apuração';
  else if (g.porMes && nv)
    t = 'média de ' + nv + (nv === 1 ? ' mês' : ' meses') + (nv < n && SEM_DESFECHO[cod] ? ' com quem fechou o ciclo' : '');
  if (ac != null && SEM_DESFECHO[cod]) t += (t ? ' · ' : '') + 'acompanhamento (situação): ' + fmt(ac, tipo);
  if (g.vals && g.vals.length > 1) {
    const acima = LIMITE_EQUIPE[cod] != null ? g.vals.filter((x) => x > LIMITE_EQUIPE[cod]).length : 0;
    t +=
      (t ? ' · ' : '') +
      'média de ' +
      g.vals.length +
      ' equipes' +
      (LIMITE_EQUIPE[cod] != null ? '; ' + acima + ' acima de ' + fmt(LIMITE_EQUIPE[cod], 'contagem') : '');
  }
  return t
    ? '<small class="obs-ap" style="display:block;font-weight:400;white-space:normal;text-align:left;min-width:12em">' + esc(t) + '</small>'
    : '';
}
// C2 e C3 chegam em dois recortes que nunca se somam. O resultado usa só o desfecho (C2: crianças que completaram 2 anos;
// C3: gestações que chegaram ao 42º dia de puerpério); a situação fica como acompanhamento.
const DOIS_RECORTES = new Set(['C2', 'C3']);
// Indicadores do cofinanciamento federal: entre meses, média dos resultados mensais; os demais somam os meses.
const MEDIA_MESES = (cod) => NOTAS.includes(cod) || /^(C7|CVAT)-/.test(cod);
// Soma as linhas num nível (município, unidade ou equipe). Linhas de vários meses (marcadas por linhasDe com _comp):
// cada mês é apurado à parte e o resultado é a média dos meses.
function agregar(linhas, chave) {
  const porComp = new Map();
  for (const l of linhas) {
    const c = l._comp || '';
    if (!porComp.has(c)) porComp.set(c, []);
    porComp.get(c).push(l);
  }
  if (porComp.size <= 1) return agregarMes(linhas, chave);
  const out = new Map();
  for (const ls of porComp.values())
    for (const [k, g] of agregarMes(ls, chave)) {
      const media = MEDIA_MESES(g.codigo);
      const t = out.get(k) || { codigo: g.codigo, rot: g.rot, num: 0, den: 0, pts: 0, val: 0, ...(media ? { porMes: [] } : {}) };
      if (media) t.porMes.push(g);
      if (!g.semDesfecho) {
        t.num += g.num || 0;
        t.den += g.den || 0;
        t.pts += g.pts || 0;
        t.val += g.val || 0;
      }
      out.set(k, t);
    }
  // Compostos (C7, CVAT): sem numerador e denominador próprios; o resultado é a média dos meses.
  for (const t of out.values())
    if (t.porMes && t.porMes.some((x) => x.direto !== undefined)) t.direto = mediaMeses(t.porMes.map((x) => x.direto));
  return out;
}
function agregarMes(linhas, chave) {
  const m = new Map();
  for (const l of linhas) {
    const k = l.codigo + '|' + chave(l);
    const g = m.get(k) || { codigo: l.codigo, rot: chave(l), num: 0, den: 0, pts: 0, val: 0 };
    let alvo = g;
    if (DOIS_RECORTES.has(l.codigo)) {
      if (l.recorte === 'desfecho') g.temDesfecho = true;
      else {
        if (l._semLeitura) g.semLeitura = true;
        alvo = g.acomp = g.acomp || { codigo: l.codigo, num: 0, den: 0, pts: 0, val: 0 };
      }
    }
    alvo.num += l.numerador || 0;
    alvo.den += l.denominador || 0;
    alvo.pts += l.somaPontos || 0;
    alvo.val += l.valor || 0;
    if (POR_EQUIPE.has(l.codigo)) (g.vals = g.vals || []).push(l.valor || 0);
    m.set(k, g);
  }
  for (const g of m.values()) if (DOIS_RECORTES.has(g.codigo) && !g.temDesfecho) g.semDesfecho = true;
  // C7: nota a partir dos itens A a D (pesos 20, 30, 30, 20). CVAT: escores do cadastro e do acompanhamento.
  const rots = new Set([...m.values()].map((g) => g.rot));
  for (const r of rots) {
    const it = (x) => m.get('C7-' + x + '|' + r);
    if (['A', 'B', 'C', 'D'].some(it)) {
      let n = 0;
      [
        ['A', 20],
        ['B', 30],
        ['C', 30],
        ['D', 20],
      ].forEach(([x, p]) => {
        const g = it(x);
        if (g && g.den) n += (g.num / g.den) * p;
      });
      m.set('C7|' + r, { codigo: 'C7', rot: r, direto: n });
    }
    const cad = m.get('CVAT-CAD|' + r),
      aco = m.get('CVAT-ACO|' + r);
    if (cad && aco) {
      const f = (v, e) => (v > 85 ? e[0] : v >= 65 ? e[1] : v >= 45 ? e[2] : e[3]);
      const ic = cad.den ? (100 * cad.num) / cad.den : 0,
        ia = aco.den ? (100 * aco.num) / aco.den : 0;
      m.set('CVAT|' + r, { codigo: 'CVAT', rot: r, direto: f(ic, [3, 2.25, 1.5, 0.75]) + f(ia, [7, 5.25, 3.5, 1.75]) });
    }
  }
  return m;
}
// Faixas confirmadas: boas práticas C2 a C7 e CR1 a CR4 (0 a 100), vínculo CVAT (NT 8/2026) e M1 (NT 43/2026).
const FAIXA = {
  C1: 'x',
  C2: 'bp',
  C3: 'bp',
  C4: 'bp',
  C5: 'bp',
  C6: 'bp',
  C7: 'bp',
  CVAT: 'cvat',
  B1: 'x',
  B2: 'bp', // nota B2: Ótimo >75, Bom >50, Suficiente >25, Regular ≤25 (em %)
  B3: 'x',
  B4: 'x',
  B5: 'x',
  B6: 'x',
  M1: 'm1',
  M2: 'x',
  CR1: 'bp',
  CR2: 'bp',
  CR3: 'bp',
  CR4: 'bp',
};
// Faixas conferidas em 07/12/2026 com o item 30 (Parâmetro) das notas metodológicas vigentes do Ministério da Saúde:
// C1 (SEI 0054814890, jun/2026), B1, B3, B5 e B6 (SEI 25000.053348/2026-78, mai/2026) e M2 (NT nº 44/2026-CGIAD/DEAPS/SAPS/MS).
// B4: a Coordenação-Geral de Saúde Bucal (CGSB/MS) confirmou por e-mail, em 16/12/2026, que os limites (0,25; 0,5; 1) são percentuais.
// Indicadores com escala ainda não confirmada pelo Ministério recebem asterisco; hoje, nenhum.
const A_CONFIRMAR = new Set([]);
const FAIXAX = {
  C1: [
    [0, 10, 'r'],
    [10, 30, 's'],
    [30, 50, 'b'],
    [50, 70, 'o'],
    [70, 1e9, 'r'],
  ],
  B1: [
    [0, 0.25, 'r'],
    [0.25, 0.75, 's'],
    [0.75, 1.25, 'b'],
    [1.25, 1e9, 'o'],
  ],
  B3: [
    [0, 3, 'r'],
    [3, 10, 'o'],
    [10, 12, 'b'],
    [12, 14, 's'],
    [14, 1e9, 'r'],
  ],
  // B4: limites em percentual, como esclarecido pela CGSB/MS (16/12/2026): Regular ≤ 0,25%; Suficiente > 0,25% e ≤ 0,5%;
  // Bom > 0,5% e ≤ 1%; Ótimo > 1%. Exemplo da CGSB: 120 ÷ 400 × 100 = 30% é Ótimo.
  B4: [
    [0, 0.25, 'r'],
    [0.25, 0.5, 's'],
    [0.5, 1, 'b'],
    [1, 1e9, 'o'],
  ],
  B5: [
    [0, 40, 'r'],
    [40, 55, 's'],
    [55, 65, 'b'],
    [65, 85, 'o'],
    [85, 1e9, 'r'],
  ],
  B6: [
    [0, 3, 'r'],
    [3, 6, 's'],
    [6, 8, 'b'],
    [8, 1e9, 'o'],
  ],
  M2: [
    [0, 1, 'r'],
    [1, 2.5, 's'],
    [2.5, 5, 'b'],
    [5, 1e9, 'o'],
  ],
};
const NOTAS = [
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'C6',
  'C7',
  'CVAT',
  'B1',
  'B2',
  'B3',
  'B4',
  'B5',
  'B6',
  'M1',
  'M2',
  'CR1',
  'CR2',
  'CR3',
  'CR4',
];
const ABERTA_ESQ = new Set(['C1', 'B1', 'B4', 'B6', 'M2']);
const grupoDe = (cod) => (GRUPOS.find((g) => g[1].includes(cod)) || [''])[0];
function conceito(cod, v) {
  if (v == null || isNaN(v)) return null;
  const f = FAIXA[cod];
  if (f === 'bp') return v > 75 ? 'o' : v > 50 ? 'b' : v > 25 ? 's' : 'r';
  if (f === 'cvat') return v > 8.5 ? 'o' : v >= 7 ? 'b' : v >= 5 ? 's' : 'r';
  if (f === 'm1') return v > 3 ? 'o' : v > 2 ? 'b' : v > 1 ? 's' : 'r';
  if (f === 'x') {
    // Fronteiras como nas notas do MS: C1, B1, B4, B6 e M2 usam "> a e ≤ b"; B3 e B5 usam "≥ a e < b" (na B5 o 85 ainda é Ótimo).
    if (cod === 'B5' && v === 85) return 'o';
    const abertaEsq = ABERTA_ESQ.has(cod);
    const t = FAIXAX[cod].find(([a, b]) => (abertaEsq ? (v > a || (a === 0 && v >= 0)) && v <= b : v >= a && v < b));
    return t ? t[2] : null;
  }
  return null;
}
// As notas são por equipe. Em mais de uma equipe (município, unidade, seleção) o valor é o agregado e a classe é de cada equipe:
// devolve quantas equipes caem em cada classe (n = equipes com faixa).
function distEquipes(cod, ls, tipo) {
  const c = { o: 0, b: 0, s: 0, r: 0 };
  let n = 0,
    fora = 0,
    aguardando = 0;
  [...agregar(ls, (l) => l.unidade + ' · ' + l.equipe).values()]
    .filter((g) => g.codigo === cod)
    .forEach((g) => {
      const v = resultado(g, tipo),
        k = conceito(cod, v);
      if (k) {
        c[k]++;
        n++;
      } else if (v == null && SEM_DESFECHO[cod]) {
        fora++;
        if (g.porMes ? g.porMes.every((x) => x.semLeitura) : g.semLeitura) aguardando++;
      }
    });
  // fora: equipes da C2/C3 sem resultado, para não sumirem da contagem; aguardando: porque o mês ainda não teve a leitura.
  return { c, n, fora, aguardando };
}
// Quais equipes estão em cada classe, com o valor de cada uma (pior primeiro nas classes ruins fica a cargo do chamador).
function equipesPorClasse(cod, ls, tipo) {
  const r = { o: [], b: [], s: [], r: [] };
  for (const [chave, g] of agregar(ls, (l) => l.unidade + ' · ' + l.equipe)) {
    if (g.codigo !== cod) continue;
    const v = resultado(g, tipo),
      k = conceito(cod, v);
    if (k) r[k].push({ nome: chave.slice(chave.indexOf('|') + 1), v });
  }
  Object.values(r).forEach((a) => a.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')));
  return r;
}
const nomesDe = (cod, ls, tipo, k) =>
  equipesPorClasse(cod, ls, tipo)
    [k].map((e) => e.nome)
    .join('\n');
const NOMEC = { o: 'Ótimo', b: 'Bom', s: 'Suficiente', r: 'Regular' },
  PILL = { o: 'c-o', b: 'c-b', s: 'c-s', r: 'c-r' };
const aconf = (cod) =>
  A_CONFIRMAR.has(cod)
    ? '<abbr title="Limites da nota (0,25; 0,5; 1) lidos como proporção (25%, 50% e 100%); a nota não informa a escala" style="text-decoration:none;cursor:help">*</abbr>'
    : '';
const pc = (cod, v) => {
  const k = conceito(cod, v);
  return k ? ' <span class="pill ' + PILL[k] + '">' + NOMEC[k] + '</span>' + aconf(cod) : '';
};
// Valor agregado de mais de uma equipe: em vez de uma classe só, quantas equipes em cada classe (com uma equipe só, a classe dela).
const pcAgg = (cod, v, ls, tipo) => {
  const d = distEquipes(cod, ls, tipo);
  if (d.n < 2) return pc(cod, v);
  return (
    '<br><small style="color:#4A5670;font-weight:600">por equipe:</small> ' +
    ['o', 'b', 's', 'r']
      .filter((k) => d.c[k])
      .map(
        (k) =>
          '<span class="pill ' +
          PILL[k] +
          '" style="margin:2px 4px 0 0" title="' +
          esc(nomesDe(cod, ls, tipo, k)) +
          '">' +
          d.c[k] +
          ' ' +
          NOMEC[k] +
          '</span>',
      )
      .join('') +
    aconf(cod)
  );
};
// Filtro opcional de equipe ("unidade|equipe"), definido pela página de indicadores.
let FILTRO_EQ = '';
const doEq = (l) => !FILTRO_EQ || l.unidade + '|' + l.equipe === FILTRO_EQ;
function linhasDe(cod, comps, un) {
  let ls = [];
  // Cada linha leva a competência (_comp): com vários meses, agregar() apura mês a mês.
  // C2/C3: mês em que ainda não houve a leitura de quem fecha o ciclo (nenhuma linha de desfecho) fica marcado (_semLeitura).
  comps.forEach((c) => {
    const doMes = (dados[c] || []).filter(
      (l) => l.codigo === cod || (cod === 'C7' && /^C7-/.test(l.codigo)) || (cod === 'CVAT' && /^CVAT-/.test(l.codigo)),
    );
    const semLeitura = DOIS_RECORTES.has(cod) && !doMes.some((l) => l.recorte === 'desfecho');
    ls.push(
      ...doMes.map((l) =>
        comps.length > 1 || semLeitura
          ? Object.assign(comps.length > 1 ? { _comp: c } : {}, semLeitura ? { _semLeitura: true } : {}, l)
          : l,
      ),
    );
  });
  ls = ls.filter((l) => l.recorte !== 'desfecho' || cod === 'C2' || cod === 'C3');
  if (FILTRO_EQ) ls = ls.filter(doEq);
  return un ? ls.filter((l) => l.unidade === un) : ls;
}

// ---------- comparabilidade ----------
// Indicadores de situação (acompanhamento de pessoas): o PEC informa a situação de hoje, então mês coletado muito depois
// de acabar é estimativa e tende a sair mais baixo. Numa comparação, a diferença pode ser efeito da coleta.
const DE_SITUACAO = /^(C[2-7]|CVAT|CR[2-4])/;
// Mês coletado mais de 12 dias depois do seu fim (a mesma regra do aviso de coleta retroativa do Dashboard).
const coletaTardia = (competencia, ultimaColetaEm) => {
  const [a, m] = String(competencia).split('-').map(Number);
  return !!ultimaColetaEm && Date.parse(ultimaColetaEm) - Date.UTC(a, m, 1) > 12 * 86400000;
};
