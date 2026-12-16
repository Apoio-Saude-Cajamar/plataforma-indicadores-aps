// Painel APS · relatório (estado e utilidades do relatório). Script comum: usa as funções e dados declarados nos outros arquivos relatorio-*.js.
const $ = (id) => document.getElementById(id);
let dados = {},
  ABS = {},
  LANC = [],
  VAC = [],
  NESF = null,
  parcela = PARCELAS[2],
  ERRO = false,
  USUARIO = null,
  FILAS = null,
  COMPS = [];
const Q14 = 19.59;
// Competência do relatório: um mês ("AAAA-MM") ou um quadrimestre ("AAAA-Qn", meses com coleta dentro dele).
const ehQuad = (c) => /-Q\d$/.test(String(c));
const quadDoMes = (m) => m.slice(0, 4) + '-Q' + Math.ceil(Number(m.slice(5, 7)) / 4);
function mesesDe(c) {
  if (!ehQuad(c)) return [c];
  return COMPS.filter((m) => !ehQuad(m) && quadDoMes(m) === c).sort();
}
const ultimoMes = (c) => mesesDe(c).slice(-1)[0] || c;
// Opções do emissor nos relatórios com régua: referência do município, legenda e série histórica.
const OPC = { ref: true, leg: true, serie: false, pers: false, pad: false, sep: false, resumo: false, det: true };
// Meses coletados depois do fechamento (estimativa nos indicadores de situação).
let TARDIAS = new Set();
const mesAbr = (m) => MES_ABR[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
// Persistência: há quantos meses seguidos, até o último, o indicador está em Regular ou Suficiente. Separa o que é
// problema antigo (3 meses ou mais) do que acabou de cair ou está oscilando. valorDoMes(m) devolve o resultado ou null.
function persistenciaHtml(cod, comp, valorDoMes) {
  if (!OPC.pers) return '';
  const ks = mesesSerie(comp)
    .map((m) => ({ m, k: conceito(cod, valorDoMes(m)) }))
    .filter((p) => p.k);
  const baixo = (k) => k === 'r' || k === 's';
  let n = 0;
  while (n < ks.length && baixo(ks[ks.length - 1 - n].k)) n++;
  const est =
    DE_SITUACAO.test(cod) && ks.slice(ks.length - n).some((p) => TARDIAS.has(p.m))
      ? ' Inclui mês coletado depois do fechamento (estimativa).'
      : '';
  let rot, txt;
  if (ks.length < 3) {
    rot = 'Histórico curto';
    txt = ks.length + (ks.length === 1 ? ' mês' : ' meses') + ' com resultado: ainda não dá para dizer se é persistente.';
  } else if (n >= 3) {
    rot = 'Persistente';
    txt =
      'em Regular ou Suficiente ' +
      (n === ks.length ? 'em todos os ' + n + ' meses da série' : 'há ' + n + ' meses seguidos') +
      ' (desde ' +
      mesAbr(ks[ks.length - n].m) +
      '). Pede mudança de processo, não só reforço.' +
      est;
  } else if (n > 0) {
    const ant = ks[ks.length - 1 - n];
    rot = 'Recente';
    txt =
      'caiu há ' +
      n +
      (n === 1 ? ' mês' : ' meses') +
      '; estava em ' +
      NOMEC[ant.k] +
      ' em ' +
      mesAbr(ant.m) +
      '. Verificar o que mudou no período.' +
      est;
  } else {
    const u = ks[ks.length - 1];
    rot = 'Oscilando';
    txt = 'no último mês (' + mesAbr(u.m) + ') ficou em ' + NOMEC[u.k] + '.';
  }
  return '<p class="pers p-' + rot.slice(0, 3).toLowerCase() + '"><b>' + rot + ':</b> ' + txt + '</p>';
}
const N_SERIE = 6;
// Meses da série histórica: os últimos com coleta, até o último mês da competência do relatório.
const mesesSerie = (c) =>
  COMPS.filter((m) => !ehQuad(m) && m <= ultimoMes(c))
    .sort()
    .slice(-N_SERIE);
const MES_ABR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// Série histórica de um indicador: o resultado de cada mês, com um traço da evolução. valorDoMes(m) devolve o resultado ou null.
function serieHtml(comp, tipo, valorDoMes) {
  if (!OPC.serie) return '';
  const pts = mesesSerie(comp).map((m) => ({ m, v: valorDoMes(m) }));
  const ok = pts.filter((p) => p.v != null);
  if (ok.length < 2) return '';
  const mn = Math.min(...ok.map((p) => p.v)),
    mx = Math.max(...ok.map((p) => p.v));
  const L = 110,
    A = 22,
    x = (i) => 4 + (pts.length > 1 ? (i / (pts.length - 1)) * (L - 8) : 0),
    y = (v) => (mx === mn ? A / 2 : A - 4 - ((v - mn) / (mx - mn)) * (A - 8));
  const xy = pts.map((p, i) => (p.v == null ? null : [x(i).toFixed(1), y(p.v).toFixed(1)])).filter(Boolean);
  return (
    '<div class="serie"><svg viewBox="0 0 ' +
    L +
    ' ' +
    A +
    '" width="' +
    L +
    '" height="' +
    A +
    '" role="img" aria-label="Evolução nos últimos meses"><polyline fill="none" stroke="#1f3c72" stroke-width="1.5" points="' +
    xy.map((p) => p.join(',')).join(' ') +
    '"/>' +
    xy
      .map((p, i) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === xy.length - 1 ? 2.6 : 1.8) + '" fill="#1f3c72"/>')
      .join('') +
    '</svg>' +
    pts
      .map(
        (p) =>
          '<span><small>' +
          MES_ABR[+p.m.slice(5, 7) - 1] +
          '/' +
          p.m.slice(2, 4) +
          '</small><b>' +
          (p.v == null ? '–' : fmt(p.v, tipo)) +
          '</b></span>',
      )
      .join('') +
    '</div>'
  );
}
const NOTA_SERIE = () =>
  OPC.serie
    ? '<p><small>Série histórica: resultado de cada mês nos últimos ' +
      N_SERIE +
      ' meses com coleta. Nos indicadores de acompanhamento de pessoas, mês coletado depois do seu fechamento é estimativa.</small></p>'
    : '';
const linhasComp = (c) => mesesDe(c).flatMap((m) => dados[m] || []);
// Meses usados por indicador: os municipais de retrato do mês usam o último mês; os federais, todos (média dos meses).
const mesesPara = (cod, c) => (NAO_SOMA_MESES.has(cod) ? [ultimoMes(c)] : mesesDe(c));
const TITULOS = {
  geral: 'Visão geral da Atenção Primária',
  federal: 'Cofinanciamento federal · indicadores',
  regua: 'Cofinanciamento federal · gráfico com réguas',
  equipes: 'Relatório por equipe · cofinanciamento federal',
  unidades: 'Relatório por unidade · cofinanciamento federal',
  agrupado: 'Relatório agrupado · cofinanciamento federal',
  lote: 'Relatório em lote · cofinanciamento federal',
  estadual: 'Cofinanciamento estadual · IGM SUS Paulista',
  municipal: 'Acompanhamento municipal',
  absenteismo: 'Absenteísmo e filas',
  profissionais: 'Relatório por profissional · agenda, absenteísmo e equipe',
  b4: 'Conferência da B4 · escovação supervisionada por eSB',
  completo: 'Relatório completo da Atenção Primária',
};
const PERFIL = { admin: 'administrador', gestor: 'gestor', leitor: 'leitor' };
const num = (v, c = 1) => (v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: c }));
const pct = (v) => (v == null ? '—' : num(v, 1) + '%');
// Mais de uma equipe: quantas em cada classe (a nota é por equipe; o valor ao lado é o agregado).
const kpillDist = (d) =>
  d && d.n > 1
    ? '<small>por equipe:</small> ' +
      ['o', 'b', 's', 'r']
        .filter((k) => d.c[k])
        .map((k) => '<span class="cc k-' + k + '">' + d.c[k] + ' ' + NOMEC[k] + '</span>')
        .join(' ') +
      (d.fora
        ? ' <span class="cc">' + d.fora + (d.aguardando === d.fora ? ' aguardando leitura' : ' sem ninguém fechando o ciclo') + '</span>'
        : '')
    : '';
// Barra horizontal (classes .bar do relatorio.css): valor v numa escala de 0 a max, com traço na meta.
const barra = (v, max, meta, cor) => {
  const p = (x) => Math.max(0, Math.min(100, (x / max) * 100)).toFixed(1) + '%';
  return (
    '<div class="bar">' +
    (v == null || isNaN(v) ? '' : '<span style="width:' + p(v) + ';background:' + cor + '"></span>') +
    (meta == null ? '' : '<em style="left:' + p(meta) + '"></em>') +
    '</div>'
  );
};
const kpill = (k) => (k ? '<span class="cc k-' + k + '">' + NOMEC[k] + '</span>' : '');
const ehGestor = () => USUARIO && (USUARIO.perfil === 'admin' || USUARIO.perfil === 'gestor');
// Relatório restrito (b4, profissionais, filas): os perfis com acesso vêm da configuração do administrador.
const pode = (k) => !!USUARIO && (USUARIO.relatorios ? USUARIO.relatorios.includes(k) : ehGestor());
const med = (a) => {
  if (!a.length) return null;
  const o = a.slice().sort((x, y) => x - y),
    m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : Math.round((o[m - 1] + o[m]) / 2);
};
