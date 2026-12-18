// Relatório "Conferência da B4 (saúde bucal)": uma página por eSB com os números da escovação supervisionada, a série
// dos últimos 6 meses e o que conferir. Dados de /api/v1/conferencia-b4 (B4CONF), só contagens por equipe; nenhum nome
// de criança ou de profissional. Restrito aos perfis que o administrador liberar (padrão: administrador e gestor).
let B4CONF = null;
const NIVEL_B4 = { erro: 'Erro', atencao: 'Atenção', info: 'Informação' };

function secConferenciaB4(comp, un) {
  if (!pode('b4'))
    return '<h2>Conferência da B4</h2><p class="vazio">Seu perfil não tem acesso a este relatório. O administrador define o acesso na página Usuários.</p>';
  const mes = ultimoMes(comp);
  if (!B4CONF || B4CONF.competencia !== mes)
    return '<h2>Conferência da B4</h2><p class="vazio">Carregando a conferência de ' + esc(mesLong(mes)) + '…</p>';
  const linhas = B4CONF.linhas.filter((l) => !un || l.unidade === un);
  if (!linhas.length) return '<h2>Conferência da B4</h2><p class="vazio">Nenhuma eSB com B4 coletada em ' + esc(mesLong(mes)) + '.</p>';
  const res = (l) => (l.denominador ? (100 * l.criancas) / l.denominador : null);
  const relevantes = (l) => (l.achados || []).filter((a) => a.nivel !== 'info').length;
  const L = B4CONF.limites || {};
  let out =
    '<section class="pag"><h2>Resumo da conferência</h2><p>Escovação supervisionada (B4) em ' +
    esc(mesLong(mes)) +
    (comp !== mes ? ' (último mês do quadrimestre escolhido)' : '') +
    ', por equipe de saúde bucal, com os dados coletados do PEC e-SUS. ' +
    linhas.length +
    ' eSB; ' +
    linhas.filter((l) => relevantes(l)).length +
    ' com ponto de atenção. Resultado = crianças de 6 a 12 anos escovadas ÷ crianças de 6 a 12 anos vinculadas × 100.</p>' +
    '<table class="csv"><thead><tr><th>Unidade</th><th>Equipe</th><th class="n">Crianças escovadas</th><th class="n">Vinculadas</th><th class="n">Resultado</th><th>Faixa</th><th class="n">Atividades</th><th class="n">Pontos de atenção</th></tr></thead><tbody>' +
    linhas
      .map((l) => {
        const v = res(l);
        return (
          '<tr><td>' +
          esc(l.unidade) +
          '</td><td>' +
          esc(l.equipe || l.ine) +
          '</td><td class="n">' +
          num(l.criancas, 0) +
          '</td><td class="n">' +
          num(l.denominador, 0) +
          '</td><td class="n">' +
          (v == null ? '—' : pct(v)) +
          '</td><td>' +
          kpill(v == null ? null : conceito('B4', v)) +
          '</td><td class="n">' +
          (l.semConferencia ? '—' : num(l.atividades, 0)) +
          '</td><td class="n">' +
          (relevantes(l) || '—') +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></section>';
  for (const l of linhas) {
    const v = res(l);
    const fila = (rot, val) => '<tr><td>' + rot + '</td><td class="n">' + val + '</td></tr>';
    const ach = l.achados || [];
    out +=
      '<section class="pag"><table class="rep"><thead><tr><th><div class="ebn n-e"><small>Equipe de saúde bucal</small><b>' +
      esc(l.equipe || l.ine) +
      '</b><span>' +
      esc(l.unidade + (l.ine && l.ine !== l.equipe ? ' · INE ' + l.ine : '')) +
      '</span></div></th></tr></thead><tbody><tr><td>' +
      '<div class="cards"><div class="card"><small>Resultado da B4</small><div class="v">' +
      (v == null ? '—' : pct(v)) +
      '</div><small>' +
      num(l.criancas, 0) +
      ' escovadas ÷ ' +
      num(l.denominador, 0) +
      ' vinculadas</small></div><div class="card"><small>Faixa</small><div class="v">' +
      (kpill(v == null ? null : conceito('B4', v)) || '—') +
      '</div><small>' +
      (ach.filter((a) => a.nivel !== 'info').length ? 'com ponto de atenção' : 'sem ponto de atenção') +
      '</small></div></div>' +
      '<h3>O que conferir</h3>' +
      (ach.length
        ? '<ul>' + ach.map((a) => '<li><b>' + NIVEL_B4[a.nivel] + ':</b> ' + esc(a.texto) + '</li>').join('') + '</ul>'
        : '<p>Nenhuma inconsistência pelos critérios desta conferência.</p>') +
      (l.semConferencia
        ? '<p><small>A coleta deste mês não trouxe o detalhe das atividades (versão anterior da extensão): só crianças e vinculadas foram conferidas.</small></p>'
        : '<h3>Atividades do mês</h3><table class="csv"><tbody>' +
          fila('Atividades de escovação', num(l.atividades, 0)) +
          fila('Participações (todas as idades)', num(l.participacoes, 0)) +
          fila('Média de participantes por atividade', num(l.mediaPorAtividade, 1)) +
          fila('Maior atividade (participantes)', num(l.maiorAtividade, 0)) +
          fila('Participações de 6 a 12 anos', num(l.participacoesFaixa, 0)) +
          fila('Vezes por criança no mês', num(l.vezesPorCrianca, 1)) +
          fila(
            'Participações de 6 a 12 anos sem CPF ou CNS',
            num(l.semDocumento, 0) + (l.pctSemDocumento != null ? ' (' + pct(l.pctSemDocumento * 100) + ')' : ''),
          ) +
          fila('Crianças também contadas em outra eSB', num(l.criancasEmOutraEquipe, 0)) +
          fila('Escovações só com TSB ou ASB', num(l.semDentista, 0)) +
          fila('Escovações sem CBO aceito (não contam)', num(l.semCbo, 0)) +
          (l.quadrimestre
            ? fila(
                'Crianças escovadas no quadrimestre ' + esc(l.quadrimestre) + ' (soma dos meses lidos: ' + l.mesesQuadrimestre + ')',
                num(l.criancasQuadrimestre, 0),
              )
            : '') +
          '</tbody></table>') +
      '<h3>Últimos 6 meses</h3><table class="csv"><thead><tr><th>Mês</th><th class="n">Crianças escovadas</th><th class="n">Vinculadas</th><th class="n">Resultado</th></tr></thead><tbody>' +
      (l.serie || [])
        .map(
          (s) =>
            '<tr><td>' +
            esc(mesLong(s.competencia)) +
            '</td><td class="n">' +
            (s.criancas == null ? 'sem coleta' : num(s.criancas, 0)) +
            '</td><td class="n">' +
            (s.denominador == null ? '—' : num(s.denominador, 0)) +
            '</td><td class="n">' +
            (s.criancas != null && s.denominador ? pct((100 * s.criancas) / s.denominador) : '—') +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table></td></tr></tbody></table></section>';
  }
  out +=
    '<section class="pag"><h2>Critérios da conferência</h2><ul>' +
    '<li>Mais crianças escovadas que vinculadas (resultado acima de 100%), ou crianças escovadas sem vinculadas lidas (denominador 0).</li>' +
    '<li>Duas eSB com as mesmas atividades, participações e crianças no mês.</li>' +
    '<li>Média acima de ' +
    num(L.mediaPorAtividade, 0) +
    ' participantes por atividade, ou uma atividade com mais de ' +
    num(L.maiorAtividade, 0) +
    '.</li>' +
    '<li>Mais de ' +
    num((L.semDocumento || 0) * 100, 0) +
    '% das participações de 6 a 12 anos sem CPF ou CNS válido.</li>' +
    '<li>Cada criança presente mais de ' +
    num(L.repeticao, 0) +
    ' vezes no mês, em média (informação: a B4 conta a criança uma vez).</li>' +
    '<li>Nenhuma criança escovada no quadrimestre até o mês (jan–abr, mai–ago, set–dez). Pela nota metodológica, a escovação pode ser feita em qualquer mês do quadrimestre: mês sem escovação, sozinho, não é pendência.</li>' +
    '<li>Escovações só com TSB ou ASB, sem CBO aceito ou com criança também contada em outra eSB (informação).</li>' +
    '</ul><p><small>Os pontos indicam o que conferir no PEC; não afirmam erro de registro.</small></p></section>';
  return out;
}

async function carregarB4(comp) {
  if (!pode('b4') || !comp) return;
  const mes = ultimoMes(comp);
  if (B4CONF && B4CONF.competencia === mes) return;
  try {
    const r = await fetch('/api/v1/conferencia-b4?competencia=' + mes, { credentials: 'same-origin' });
    B4CONF = r.ok ? await r.json() : { competencia: mes, linhas: [] };
  } catch (_) {
    B4CONF = { competencia: mes, linhas: [] };
  }
}
