// Cálculo do cofinanciamento estadual (IGM SUS Paulista): parcelas, valor vigente, pontuação e estimativa do PEC.
// Usa as variáveis globais LANC, VAC, NESF e parcela, declaradas pela página; as regras vêm de estadual-regras.js.
const R = window.ESTADUAL_REGRAS;
const PARCELAS = [
  // c e n = nome da parcela (o mês do pagamento fica em 'mes', citado só onde se fala do pagamento); p = período de avaliação; ant = período de comparação.
  // oficial = rótulo da mesma parcela no painel da SES-SP, citado só onde se explica como achar o dado lá.
  { c: '1ª parcela de 2026', mes: 'maio de 2026', n: '1ª parcela de 2026', oficial: 'Q1.2026', p: '2025-Q3', ant: '2025-Q2' },
  {
    c: '2ª parcela de 2026',
    mes: 'setembro de 2026',
    n: '2ª parcela de 2026',
    oficial: 'Q2.2026',
    p: '2026-Q1',
    ant: '2025-Q3',
  },
  {
    c: '3ª parcela de 2026',
    mes: 'dezembro de 2026',
    n: '3ª parcela de 2026',
    oficial: 'Q3.2026',
    p: '2026-Q2',
    ant: '2026-Q1',
  },
];
// Nome do período por extenso, sem siglas: "3º quadrimestre de 2025 (setembro a dezembro)"; também aceita mês (AAAA-MM) e ano.
const MESES_Q = { 1: 'janeiro a abril', 2: 'maio a agosto', 3: 'setembro a dezembro' };
const MESES_N = [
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
const NOMEQ = (p) => {
  const [a, r] = String(p).split('-');
  if (!r) return a;
  return r[0] === 'Q' ? r[1] + 'º quadrimestre de ' + a + ' (' + MESES_Q[r[1]] + ')' : MESES_N[Number(r) - 1] + ' de ' + a;
};
// Forma curta, para cabeçalho de coluna.
const CURTOQ = (p) => {
  const [a, r] = String(p).split('-');
  return r && r[0] === 'Q' ? r[1] + 'º quad. de ' + a : NOMEQ(p);
};
const fmtE = (v, c = 1) => (v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c }));
const vig = (item, per) => LANC.find((l) => l.item === item && l.periodo === per) || null;
function alvo(id, per) {
  const ano = per.slice(0, 4);
  const l = LANC.filter((x) => x.item === id && x.periodo.startsWith(ano)).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
  return l ? l.valor : null;
}
// Indicadores que não seguem o quadrimestre de avaliação: o que o painel oficial usa em 2026.
function periodoDe(it, P) {
  if (/^hpv/.test(it.id)) return 'anos: 2024 comparado com 2025';
  if (it.tipo === 'mortalidade') return 'janelas: 2021 a 2023 comparada com 2022 a 2024';
  if (it.tipo === 'liraa') return 'ciclo de 2026 avaliado na ' + P.c;
  if (it.tipo === 'materno') return 'ano de 2024';
  return '';
}
// HPV, mortalidade infantil e óbito materno usam ano ou janela de anos: o mesmo dado vale para as três competências de 2026.
const ANUAL = (it) => /^hpv/.test(it.id) || it.tipo === 'mortalidade' || it.tipo === 'materno';
// Último lançamento do item em qualquer competência do ano (para os indicadores anuais).
function doAno(id) {
  const ps = PARCELAS.map((P) => P.p);
  return LANC.filter((l) => l.item === id && ps.includes(l.periodo)).sort((a, b) => b.periodo.localeCompare(a.periodo))[0] || null;
}
function dadosItem(it, P) {
  // Lançamento do próprio item; o HPV feminino e o masculino aceitam o lançamento antigo, que era único.
  // Nos anuais, sem lançamento na competência vale o de outra competência do ano, e não há "anterior" vindo do quadrimestre passado.
  const anual = ANUAL(it);
  const l =
      vig(it.id, P.p) || (it.legado ? vig(it.legado, P.p) : null) || (anual ? doAno(it.id) || (it.legado ? doAno(it.legado) : null) : null),
    ant = anual ? null : vig(it.id, P.ant);
  const d = {
    valor: l ? l.valor : null,
    anterior: l && l.anterior != null ? l.anterior : ant ? ant.valor : null,
    mediana: l ? l.mediana : null,
    quartil: l ? l.quartil : null,
    quartilAnt: l && l.quartilAnt != null ? l.quartilAnt : ant ? ant.quartil : null,
    origem: l
      ? (l.item === it.id ? 'lançamento' : 'lançamento único de HPV (média de feminino e masculino)') +
        (l.periodo !== P.p ? ', feito na ' + PARCELAS.find((x) => x.p === l.periodo).c : '')
      : null,
  };
  if (it.id === 'mortalidade' && l && l.anterior == null && ant) {
    d.anterior = ant.valor;
  }
  if (it.tipo === 'vacina' && R.DEF[it.id]) {
    const est = R.estimativa(it.id, VAC, P.p, alvo(R.DEF[it.id].alvo, P.p));
    d.est = est;
    // Sem valor oficial, a estimativa do PEC entra marcada como "estimada" (mediana: a última lançada para o indicador).
    if (!l && est && est.completo && est.cobertura != null) {
      const med = LANC.filter((x) => x.item === it.id && x.mediana != null).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
      d.valor = est.cobertura;
      d.mediana = med ? med.mediana : null;
      d.origem = 'estimativa do PEC (não oficial)';
    }
  }
  // Valor da competência anterior nos indicadores sem comparação na regra: só informativo.
  if (['esf', 'sifilis', 'liraa', 'internacoes'].includes(it.tipo)) {
    const a = vig(it.tipo === 'esf' ? 'esf_cobertura' : it.id, P.ant);
    d.antInfo = a ? a.valor : null;
  }
  if (it.tipo === 'esf') {
    // Oficial: percentual do e-Gestor lançado para o quadrimestre. Sem ele, estimativa pelas equipes (lançadas ou lidas no PEC hoje).
    const of = vig('esf_cobertura', P.p);
    d.cobertura = of ? of.valor : null;
    d.nEsf = of ? null : l ? l.valor : NESF;
    d.oficial = !!of;
    d.origem = of ? 'lançamento (e-Gestor APS)' : d.nEsf != null ? 'estimativa pelas equipes de hoje no PEC (não oficial)' : null;
    d.valor = of ? of.valor : d.nEsf;
  }
  return d;
}
function calcular() {
  const linhas = R.ITENS.map((it) => {
    const d = dadosItem(it, parcela),
      r = R.pontuar(it, d, R.POP);
    return { it, d, r };
  });
  const res = linhas.map((x) => ({ peso: x.it.peso, pct: x.r.pct }));
  const ob = vig('obito_materno', parcela.p) || doAno('obito_materno');
  return { linhas, res, nota: R.nota(res, ob ? ob.valor === 0 : undefined), ob };
}
function pill(p) {
  if (p === null) return '<span class="pill pn">sem dado</span>';
  const k = Math.round(p * 100);
  return '<span class="pill p' + k + '">' + k + '%</span>';
}
function mostra(it, d) {
  if (it.tipo === 'esf')
    return d.cobertura != null
      ? fmtE(d.cobertura, 1) + '%'
      : d.nEsf == null
        ? '—'
        : fmtE(d.nEsf, 0) + ' eSF · ' + fmtE(R.cobertura(d.nEsf, R.POP), 1) + '%';
  if (it.tipo === 'liraa') return d.valor == null ? '—' : d.valor ? 'realizado' : 'não realizado';
  if (it.tipo === 'mortalidade') return d.valor == null ? '—' : fmtE(d.valor, 2) + ' (' + (d.quartil || '?') + 'º quartil)';
  return (d.valor == null ? '—' : fmtE(d.valor, 2) + '%') + estPec(it, d);
}
function estPec(it, d) {
  const e = d.est;
  if (!e) return '';
  const resto =
    d.origem && d.origem.startsWith('estimativa')
      ? ''
      : e.cobertura != null && d.valor != null && e.completo
        ? ' · diferença de ' + fmtE(Math.abs(e.cobertura - d.valor), 1) + ' p.p.'
        : '';
  const cob = e.cobertura == null ? 'informe a população-alvo para calcular' : fmtE(e.cobertura, 1) + '%';
  return (
    '<small>PEC (estimativa): ' +
    cob +
    ' · ' +
    fmtE(e.doses, 0) +
    ' doses' +
    (e.completo ? '' : ' · só ' + e.meses + ' de ' + e.esperados + ' meses coletados') +
    resto +
    '</small>'
  );
}
// Coluna Comparação. Onde a regra não compara períodos (eSF, sífilis e LIRAa têm meta fixa), mostra o valor da competência
// anterior só como informação, para acompanhar a evolução; ele não entra na nota.
function ref(it, d) {
  const info = (txt) =>
    d.antInfo == null ? 'meta fixa: a regra não compara períodos' : 'anterior: ' + txt + ' (informativo, não entra na nota)';
  if (it.tipo === 'esf') return info(fmtE(d.antInfo, 1) + '%');
  if (it.tipo === 'sifilis') return info(fmtE(d.antInfo, 2) + '%');
  if (it.tipo === 'liraa') return info(d.antInfo ? 'realizado' : 'não realizado');
  if (it.tipo === 'mortalidade') return d.anterior == null ? '—' : fmtE(d.anterior, 2) + ' (' + (d.quartilAnt || '?') + 'º quartil)';
  const a = d.anterior == null ? '—' : fmtE(d.anterior, 2) + '%';
  return it.tipo === 'internacoes'
    ? 'média estadual: ' +
        (d.mediana == null ? '—' : fmtE(d.mediana, 2)) +
        (d.antInfo == null ? '' : ' · anterior: ' + fmtE(d.antInfo, 2) + '% (informativo)')
    : a + (d.mediana != null ? ' · mediana ' + fmtE(d.mediana, 2) + '%' : '');
}
function dica(x) {
  const { it, d, r } = x;
  if (it.tipo === 'esf' && d.cobertura == null && d.nEsf != null) {
    const c = R.cobertura(d.nEsf, R.POP),
      preciso = Math.ceil((0.7 * R.POP) / R.TETO_ESF);
    return r.motivo + (c < 70 ? ' Faltam ' + (preciso - d.nEsf) + ' eSF para 70%.' : '');
  }
  return r.motivo;
}
