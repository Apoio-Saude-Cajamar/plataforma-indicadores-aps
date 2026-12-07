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
const med = (a) => {
  if (!a.length) return null;
  const o = a.slice().sort((x, y) => x - y),
    m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : Math.round((o[m - 1] + o[m]) / 2);
};
