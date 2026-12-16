// Painel APS · relatório por profissional (agenda, absenteísmo e indicadores da equipe). Script comum: usa as funções e
// dados declarados nos outros arquivos relatorio-*.js. Restrito a administradores e gestores, como Filas e faltas:
// é o único relatório com nome de profissional. Os dados vêm de /api/v1/filas (FILAS), do último mês da competência.
const chaveProf = (p) => p.unidade + '|' + (p.equipe || '') + '|' + p.nome + '|' + (p.cbo || '');
// Profissionais com dado de filas ou de agenda no mês, com a grade de horários junto.
function profissionaisDe(un) {
  if (!FILAS) return [];
  const m = new Map();
  for (const p of FILAS.profissionais || []) m.set(chaveProf(p), { ...p });
  for (const h of FILAS.horarios || []) {
    const k = chaveProf(h);
    const p = m.get(k) || { unidade: h.unidade, equipe: h.equipe, cbo: h.cbo, categoria: h.categoria, nome: h.nome };
    p.grade = h.grade;
    p.ociosidade = h.ociosidade;
    m.set(k, p);
  }
  return [...m.values()]
    .filter((p) => !un || p.unidade === un)
    .sort((a, b) => ordPt(a.unidade, b.unidade) || ordPt(a.equipe || '', b.equipe || '') || ordPt(a.nome, b.nome));
}
const DIAS_P = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MOTIVO_P = {
  ATENDIMENTO_EXTERNO: 'Atendimento externo',
  ATIVIDADE_COLETIVA: 'Atividade coletiva',
  REUNIAO: 'Reunião',
  OUTRO: 'Outro',
};
// Tabela dia da semana × hora a partir da grade. celula(v) devolve o texto da célula ou null (sem dado).
function gradeHtml(grade, celula) {
  const dias = [1, 2, 3, 4, 5, 6, 7].filter((d) => grade[d] && Object.keys(grade[d]).some((h) => celula(grade[d][h]) != null));
  if (!dias.length) return '';
  const horas = [...new Set(dias.flatMap((d) => Object.keys(grade[d]).filter((h) => celula(grade[d][h]) != null)))]
    .map(Number)
    .sort((a, b) => a - b);
  const cols = [1, 2, 3, 4, 5].concat(dias.filter((d) => d > 5));
  return (
    '<table class="gprof"><thead><tr><th>Hora</th>' +
    cols.map((d) => '<th class="n">' + DIAS_P[d] + '</th>').join('') +
    '</tr></thead><tbody>' +
    horas
      .map(
        (h) =>
          '<tr><td>' +
          String(h).padStart(2, '0') +
          'h</td>' +
          cols
            .map((d) => {
              const v = grade[d] && grade[d][h] ? celula(grade[d][h]) : null;
              return '<td class="n">' + (v == null ? '<span class="sem">–</span>' : v) + '</td>';
            })
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table>'
  );
}
const MIN_CEL = 5;
function blocoAbsenteismo(p) {
  const f = p.faltas || 0,
    a = p.atendimentos || 0,
    v = f + a ? (f / (f + a)) * 100 : null;
  const vaga = !p.agendaLidaEm ? 'agenda não lida' : p.semVaga ? 'sem vaga em 90 dias' : p.diasVaga + (p.diasVaga === 1 ? ' dia' : ' dias');
  return (
    '<h3>Absenteísmo e espera</h3><div class="cards"><div class="card"><small>Absenteísmo</small><div class="v">' +
    pct(v) +
    '</div><small>' +
    (v == null ? 'sem atendimentos nem faltas no mês' : num(f, 0) + ' faltas em ' + num(f + a, 0) + ' agendamentos decididos') +
    '</small></div><div class="card"><small>Referência (Q14.2.1)</small><div class="v">' +
    num(Q14, 2) +
    '%</div><small>' +
    (v == null ? '' : v <= Q14 ? 'dentro da meta' : 'acima da meta') +
    '</small></div><div class="card"><small>Próxima vaga</small><div class="v">' +
    esc(vaga) +
    '</div><small>' +
    (p.agendaLidaEm
      ? 'na agenda lida em ' + new Date(p.agendaLidaEm).toLocaleDateString('pt-BR')
      : 'a extensão não leu a agenda deste profissional') +
    '</small></div></div>'
  );
}
function blocoFaltasHorario(p) {
  const g = p.grade || {};
  const t = gradeHtml(g, (v) => {
    const base = v[1] + v[2];
    if (!v[0]) return null;
    if (base < MIN_CEL)
      return '<span class="sem" title="menos de ' + MIN_CEL + ' agendamentos decididos">' + v[2] + ' de ' + base + '</span>';
    const tx = (v[2] / base) * 100;
    return (tx > Q14 ? '<b>' + num(tx, 0) + '%</b>' : num(tx, 0) + '%') + '<small>' + v[2] + ' de ' + base + '</small>';
  });
  return (
    '<h3>Faltas por horário</h3>' +
    (t
      ? t +
        '<p><small>Faltas ÷ agendamentos decididos (atendidos + faltas) em cada dia da semana e hora, no mês. Em negrito, acima da referência de ' +
        num(Q14, 2) +
        '%. Com menos de ' +
        MIN_CEL +
        ' agendamentos decididos aparece só a contagem.</small></p>'
      : '<p class="vazio">Sem leitura das faltas por horário deste profissional no mês.</p>')
  );
}
function blocoOciosidade(p) {
  const g = p.grade || {};
  let of = 0,
    rs = 0,
    vg = 0;
  for (const d of Object.keys(g))
    for (const h of Object.keys(g[d])) if (g[d][h].length >= 6) ((rs += g[d][h][3]), (of += g[d][h][4]), (vg += g[d][h][5]));
  if (!of)
    return '<h3>Ociosidade da agenda</h3><p class="vazio">Sem leitura da ociosidade da agenda deste profissional no mês (vem com a extensão 0.13.0 ou mais nova).</p>';
  const x = p.ociosidade || {},
    mot = Object.entries(x.m || {}).sort((a, b) => b[1] - a[1]),
    p100 = (n) => pct((n / of) * 100);
  const cartao = (rot, v, sub) =>
    '<div class="card"><small>' + rot + '</small><div class="v">' + v + '</div><small>' + sub + '</small></div>';
  return (
    '<h3>Ociosidade da agenda</h3><div class="cards c4">' +
    cartao('Ociosidade', p100(rs + vg), num(rs + vg, 0) + ' de ' + num(of, 0) + ' horários ofertados') +
    cartao('Com agendamento', p100(of - rs - vg), num(of - rs - vg, 0) + ' horários') +
    cartao('Reservados', p100(rs), num(rs, 0) + ' horários') +
    cartao('Sem agendamento', p100(vg), num(vg, 0) + ' horários vagos') +
    '</div>' +
    (mot.length
      ? '<p><b>Motivo das reservas:</b> ' +
        mot.map(([m, n]) => esc(MOTIVO_P[m] || (m.charAt(0) + m.slice(1).toLowerCase()).replace(/_/g, ' ')) + ' ' + num(n, 0)).join(' · ') +
        '.</p>'
      : '') +
    gradeHtml(g, (v) => {
      if (v.length < 6 || !v[4]) return null;
      if (v[4] < MIN_CEL) return '<span class="sem">' + (v[3] + v[5]) + ' de ' + v[4] + '</span>';
      return num(((v[3] + v[5]) / v[4]) * 100, 0) + '%<small>' + v[3] + ' res. · ' + v[5] + ' vagos</small>';
    }) +
    '<p><small>Parcela dos horários ofertados que ficou reservada ou sem agendamento, por dia da semana e hora' +
    (x.ate ? ', contada até ' + x.ate.split('-').reverse().join('/') : '') +
    '. Horário sem agendamento não quer dizer profissional parado: a demanda espontânea atendida sem agendar não aparece na agenda.' +
    (x.s ? ' ' + x.s + (x.s === 1 ? ' dia de agenda ficou' : ' dias de agenda ficaram') + ' de fora por não ter nenhum registro.' : '') +
    '</small></p>'
  );
}
const normEq = (s) =>
  String(s || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
// Indicadores de saúde bucal (B1 a B6): os que envolvem o cirurgião-dentista.
const COD_BUCAL = new Set(GRUPOS.find((g) => g[0] === 'Odontologia')[1]);
// Roda fn enxergando só os indicadores aceitos por "aceita" (a mesma técnica do filtro por tipo de equipe do relatório).
function soCodigos(aceita, fn) {
  const inteiro = {};
  for (const m of Object.keys(dados)) {
    inteiro[m] = dados[m];
    dados[m] = dados[m].filter((l) => aceita(l.codigo));
  }
  try {
    return fn();
  } finally {
    for (const m of Object.keys(inteiro)) dados[m] = inteiro[m];
  }
}
// As notas que envolvem o profissional dependem da ocupação: o cirurgião-dentista responde pelos indicadores de saúde bucal,
// apurados na equipe de saúde bucal (eSB) da unidade; médico e enfermeiro, pelos indicadores da equipe em que estão lotados.
function blocoEquipe(comp, p) {
  const dentista = p.categoria === 'Cirurgião-dentista';
  if (dentista)
    return soCodigos(
      (c) => COD_BUCAL.has(c),
      () => {
        // Com o filtro ligado, equipesDe só devolve equipes que têm indicador de saúde bucal.
        const bucais = equipesDe(comp, p.unidade),
          propria = bucais.filter((x) => normEq(x.e) === normEq(p.equipe)),
          ts = propria.length ? propria : bucais;
        if (!ts.length)
          return (
            '<h2>Indicadores de saúde bucal</h2><p class="vazio">A unidade ' +
            esc(p.unidade) +
            ' não tem indicadores de saúde bucal (B1 a B6) coletados nesta competência.</p>'
          );
        const E = { ...(ts.length === 1 ? escEquipe(ts[0]) : escEquipes(ts)), ref: OPC.ref };
        return (
          '<h2>Indicadores de saúde bucal · ' +
          esc(ts.map((t) => t.e).join(' · ')) +
          '</h2><p>Indicadores B1 a B6, os que envolvem o cirurgião-dentista. São apurados por equipe de saúde bucal, não por profissional' +
          (propria.length ? '' : '; como a agenda do profissional não aponta para uma delas, vale a equipe de saúde bucal da unidade') +
          '.</p>' +
          (OPC.leg ? legEnt(E) : '') +
          (corpoEscopo(comp, E, []) || '<p class="vazio">Sem indicadores nesta competência.</p>')
        );
      },
    );
  const t = equipesDe(comp, p.unidade).find((x) => normEq(x.e) === normEq(p.equipe));
  if (!p.equipe || !t)
    return (
      '<h2>Indicadores da equipe</h2><p class="vazio">' +
      (p.equipe
        ? 'A equipe ' + esc(p.equipe) + ' não tem indicadores coletados nesta competência.'
        : 'Profissional sem equipe na agenda do PEC.') +
      '</p>'
    );
  const E = { ...escEquipe(t), ref: OPC.ref };
  return soCodigos(
    (c) => !COD_BUCAL.has(c),
    () =>
      '<h2>Indicadores da equipe · ' +
      esc(t.e) +
      '</h2><p>Resultado da equipe em que o profissional está lotado. Os indicadores do cofinanciamento são apurados por equipe, não por profissional.</p>' +
      (OPC.leg ? legEnt(E) : '') +
      (corpoEscopo(comp, E, []) || '<p class="vazio">Sem indicadores nesta competência.</p>'),
  );
}
// Uma página (ou mais) por profissional, com o nome no topo de todas elas, na ordem unidade > equipe > profissional.
// inc: quais blocos entram. equipe: nome da equipe escolhida ('' = sem equipe) ou null para todas.
// Filtro de ocupação: "cat:Médico" pega a categoria inteira; "cbo:<nome>" pega uma ocupação (CBO) específica.
const filtroCbo = (v) => (p) => !v || (v.startsWith('cat:') ? p.categoria === v.slice(4) : (p.cbo || '') === v.slice(4));
function secProfissionais(comp, un, sel, inc, equipe, cbo) {
  if (!pode('profissionais'))
    return '<h2>Relatório por profissional</h2><p class="vazio">Seu perfil não tem acesso a este relatório. O administrador define o acesso na página Usuários.</p>';
  let ps = profissionaisDe(un);
  if (equipe != null) ps = ps.filter((p) => (p.equipe || '') === equipe);
  ps = ps.filter(filtroCbo(cbo));
  if (sel) ps = ps.filter((p) => chaveProf(p) === sel);
  if (!ps.length)
    return (
      '<h2>Relatório por profissional</h2><p class="vazio">Sem dados de Filas e faltas no mês ' +
      esc(mesLong(ultimoMes(comp))) +
      ' para este recorte.</p>'
    );
  if (!inc.abs && !inc.hor && !inc.ocio && !inc.eq)
    return '<h2>Relatório por profissional</h2><p class="vazio">Marque ao menos um item em “Incluir”.</p>';
  let out = '',
    csvl = '';
  ps.forEach((p, i) => {
    const f = p.faltas || 0,
      a = p.atendimentos || 0,
      g = p.grade || {};
    let of = 0,
      rs = 0,
      vg = 0;
    for (const d of Object.keys(g))
      for (const h of Object.keys(g[d])) if (g[d][h].length >= 6) ((rs += g[d][h][3]), (of += g[d][h][4]), (vg += g[d][h][5]));
    out +=
      '<section class="pag"><table class="rep"><thead><tr><th><div class="ebn n-e"><small>Profissional · ' +
      esc(p.categoria || '') +
      '</small><b>' +
      esc(p.nome) +
      '</b><span>' +
      esc(p.unidade + (p.equipe ? ' · ' + p.equipe : '')) +
      '</span></div></th></tr></thead><tbody><tr><td>' +
      (i === 0
        ? '<p>Dados da agenda e das faltas do profissional em ' +
          esc(mesLong(ultimoMes(comp))) +
          ', lidos do PEC e-SUS pela extensão. Documento de uso interno da gestão.</p>'
        : '') +
      (inc.abs ? blocoAbsenteismo(p) : '') +
      (inc.hor ? blocoFaltasHorario(p) : '') +
      (inc.ocio ? blocoOciosidade(p) : '') +
      (inc.eq ? blocoEquipe(comp, p) : '') +
      '</td></tr></tbody></table></section>';
    csvl +=
      '<tr><td>' +
      [
        p.unidade,
        p.equipe || '',
        p.nome,
        p.categoria || '',
        f,
        a,
        f + a ? num((f / (f + a)) * 100, 1) + '%' : '',
        !p.agendaLidaEm ? '' : p.semVaga ? '90+' : p.diasVaga,
        of || '',
        of ? rs : '',
        of ? vg : '',
        of ? num(((rs + vg) / of) * 100, 1) + '%' : '',
      ]
        .map((x) => esc(String(x)))
        .join('</td><td>') +
      '</td></tr>';
  });
  return (
    out +
    '<table class="csv so-csv"><thead><tr><th>Unidade</th><th>Equipe</th><th>Profissional</th><th>Categoria</th><th>Faltas</th><th>Atendimentos</th><th>Absenteísmo</th><th>Dias até a próxima vaga</th><th>Horários ofertados</th><th>Reservados</th><th>Sem agendamento</th><th>Ociosidade</th></tr></thead><tbody>' +
    csvl +
    '</tbody></table>' +
    (inc.eq ? NOTA_SERIE() : '')
  );
}
