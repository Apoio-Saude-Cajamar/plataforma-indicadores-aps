// Painel APS · ficha da equipe. Junta, para uma equipe, os indicadores do cofinanciamento federal (a mesma ficha do
// relatório por equipe) e a agenda dos profissionais dela: absenteísmo, espera por vaga e ociosidade. Usa as funções dos
// arquivos relatorio-*.js. Os dados de agenda vêm de /api/v1/filas e só chegam a administradores e gestores.
(() => {
  const MESL = [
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
  const mesLongo = (c) => MESL[+c.slice(5, 7) - 1] + ' de ' + c.slice(0, 4);
  const busca = (u) => fetch(u, { credentials: 'same-origin' });
  const filasDe = {};

  async function carregar(comp) {
    const meses = [...new Set([comp].concat(OPC.serie || OPC.pers ? mesesSerie(comp) : []))].filter((m) => !dados[m]);
    await Promise.all(
      meses.map(async (m) => {
        try {
          const d = await busca('/api/v1/dados?partes=indicadores,absenteismo&competencia=' + m);
          const j = d.ok ? await d.json() : {};
          dados[m] = j.indicadores || [];
          ABS[m] = j.absenteismo || [];
        } catch (_) {
          dados[m] = [];
        }
      }),
    );
    if (ehGestor() && !(comp in filasDe)) {
      try {
        const r = await busca('/api/v1/filas?competencia=' + comp);
        filasDe[comp] = r.ok ? await r.json() : null;
      } catch (_) {
        filasDe[comp] = null;
      }
    }
    FILAS = filasDe[comp] || null;
  }

  // Agenda de um profissional: faltas, espera e ociosidade, com a mesma leitura do mapa de Filas e faltas.
  function agendaDe(p) {
    const f = p.faltas || 0,
      a = p.atendimentos || 0;
    let of = 0,
      rs = 0,
      vg = 0;
    const g = p.grade || {};
    for (const d of Object.keys(g))
      if (d !== 'x')
        for (const h of Object.keys(g[d])) if (g[d][h].length >= 6) ((rs += g[d][h][3]), (of += g[d][h][4]), (vg += g[d][h][5]));
    const dias = p.agendaLidaEm ? (p.semVaga ? 91 : p.diasVaga) : null;
    const pr = of ? (rs / of) * 100 : null,
      pv = of ? (vg / of) * 100 : null;
    let leitura = '';
    if (dias != null && of) {
      if (dias > 30 && pr >= 20) leitura = 'Rever reservas: fila longa com muita agenda reservada';
      else if (dias > 30 && pv >= 20) leitura = 'Conferir a marcação: há horário vago apesar da fila';
      else if (dias > 30 && pr + pv < 20) leitura = 'Falta oferta: fila longa e agenda quase toda usada';
      else if (dias <= 15 && pv >= 20) leitura = 'Sobra oferta: vaga rápida e muito horário vago';
    }
    return { f, a, abs: f + a ? (f / (f + a)) * 100 : null, dias, of, rs, vg, pr, pv, leitura };
  }
  const diasTxt = (d) => (d == null ? 'agenda não lida' : d > 90 ? 'sem vaga em 90 dias' : d + (d === 1 ? ' dia' : ' dias'));

  function secAgenda(t) {
    if (!ehGestor())
      return '<h2>Agenda da equipe</h2><p class="vazio">Faltas, espera e ociosidade da agenda aparecem só para administradores e gestores, porque trazem nome de profissional.</p>';
    const ps = profissionaisDe(t.u).filter((p) => normEq(p.equipe) === normEq(t.e));
    if (!ps.length)
      return '<h2>Agenda da equipe</h2><p class="vazio">Nenhum profissional desta equipe tem faltas ou agenda coletadas neste mês. A ligação é feita pelo nome da equipe na agenda do PEC.</p>';
    const ls = ps.map((p) => ({ p, ...agendaDe(p) }));
    const T = ls.reduce((s, x) => ({ f: s.f + x.f, a: s.a + x.a, of: s.of + x.of, rs: s.rs + x.rs, vg: s.vg + x.vg }), {
      f: 0,
      a: 0,
      of: 0,
      rs: 0,
      vg: 0,
    });
    const abs = T.f + T.a ? (T.f / (T.f + T.a)) * 100 : null,
      esp = med(ls.filter((x) => x.dias != null).map((x) => x.dias));
    const cartao = (rot, v, sub) =>
      '<div class="card"><small>' + rot + '</small><div class="v">' + v + '</div><small>' + sub + '</small></div>';
    return (
      '<h2>Agenda da equipe</h2><div class="cards c4">' +
      cartao(
        'Absenteísmo',
        pct(abs),
        abs == null ? 'sem atendimentos nem faltas' : num(T.f, 0) + ' faltas em ' + num(T.f + T.a, 0) + ' · meta ' + num(Q14, 2) + '%',
      ) +
      cartao('Espera típica', esp == null ? '—' : diasTxt(esp), 'mediana até a próxima vaga') +
      cartao(
        'Reservados',
        T.of ? pct((T.rs / T.of) * 100) : '—',
        T.of ? num(T.rs, 0) + ' de ' + num(T.of, 0) + ' horários' : 'ociosidade não lida',
      ) +
      cartao('Sem agendamento', T.of ? pct((T.vg / T.of) * 100) : '—', T.of ? num(T.vg, 0) + ' horários vagos' : 'ociosidade não lida') +
      '</div><table class="ag"><thead><tr><th>Profissional</th><th class="n">Absenteísmo</th><th class="n">Próxima vaga</th><th class="n">Reservado</th><th class="n">Vago</th><th>Leitura</th></tr></thead><tbody>' +
      ls
        .map(
          (x) =>
            '<tr><td><b>' +
            esc(x.p.nome) +
            '</b><small>' +
            esc(x.p.categoria || '') +
            '</small></td><td class="n">' +
            pct(x.abs) +
            (x.abs == null
              ? ''
              : '<small>' + num(x.f, 0) + ' de ' + num(x.f + x.a, 0) + (x.f + x.a < 30 ? ' · pouco volume' : '') + '</small>') +
            '</td><td class="n">' +
            esc(diasTxt(x.dias)) +
            '</td><td class="n">' +
            (x.of ? pct(x.pr) : '—') +
            '</td><td class="n">' +
            (x.of ? pct(x.pv) : '—') +
            '</td><td class="lt">' +
            esc(x.leitura || '—') +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table><p><small>Absenteísmo = faltas ÷ (atendimentos + faltas) no mês. Próxima vaga = dias até o primeiro horário livre na agenda do PEC, na data da coleta. Reservado e vago = parcela dos horários ofertados. Leitura: fila longa é mais de 30 dias; vaga rápida, até 15; muito, 20% ou mais dos horários. Horário vago não quer dizer profissional parado: a demanda espontânea atendida sem agendar não aparece na agenda.</small></p>'
    );
  }

  // Síntese: frases só de contagem, pelas mesmas regras das seções abaixo.
  function sintese(comp, t, E) {
    const f = filtroDe(E);
    const ks = [];
    for (const [, gc] of GRUPOS)
      for (const cod of gc) {
        if (!faixasDe(cod)) continue;
        const cat = (window.CATALOGO || {})[cod] || { tipo: '' };
        const g = agregar(linhasDe(cod, mesesPara(cod, comp), '').filter(f), () => 'T').get(cod + '|T');
        const k = g ? conceito(cod, resultado(g, cat.tipo)) : null;
        if (k) ks.push({ cod, k });
      }
    const baixos = ks.filter((x) => x.k === 'r' || x.k === 's');
    const li = [];
    if (ks.length)
      li.push(
        '<b>Indicadores:</b> ' +
          (baixos.length
            ? baixos.length + ' de ' + ks.length + ' em Regular ou Suficiente (' + esc(baixos.map((x) => x.cod).join(', ')) + ').'
            : 'os ' + ks.length + ' com conceito estão em Bom ou Ótimo.'),
      );
    if (ehGestor()) {
      const ls = profissionaisDe(t.u)
        .filter((p) => normEq(p.equipe) === normEq(t.e))
        .map(agendaDe);
      const F = ls.reduce((s, x) => s + x.f, 0),
        A = ls.reduce((s, x) => s + x.a, 0);
      if (F + A)
        li.push(
          '<b>Faltas:</b> absenteísmo de ' +
            pct((F / (F + A)) * 100) +
            ', ' +
            ((F / (F + A)) * 100 <= Q14 ? 'dentro' : 'acima') +
            ' da meta de ' +
            num(Q14, 2) +
            '%.',
        );
      const longas = ls.filter((x) => x.dias != null && x.dias > 30).length,
        lidas = ls.filter((x) => x.dias != null).length;
      if (lidas)
        li.push(
          '<b>Espera:</b> ' +
            (longas
              ? longas + ' de ' + lidas + ' agendas com mais de 30 dias até a próxima vaga.'
              : 'nenhuma agenda com mais de 30 dias de espera.'),
        );
      const lt = ls.filter((x) => x.leitura).map((x) => x.leitura.split(':')[0].toLowerCase());
      if (lt.length) li.push('<b>Oferta:</b> ' + [...new Set(lt)].map((x) => lt.filter((y) => y === x).length + ' ' + x).join(' · ') + '.');
    }
    return li.length ? '<h2>Síntese</h2><ul class="sint">' + li.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
  }

  function desenhar() {
    const comp = $('comp').value,
      un = $('un').value;
    OPC.ref = $('opRef').checked;
    OPC.pers = $('opPers').checked;
    OPC.serie = $('opSerie').checked;
    OPC.leg = true;
    const eqs = un ? equipesDe(comp, un) : [];
    const atual = $('eq').value;
    $('eq').innerHTML =
      (un ? '' : '<option value="">Escolha a unidade</option>') + eqs.map((t) => '<option>' + esc(t.e) + '</option>').join('');
    $('eq').disabled = !eqs.length;
    if (eqs.some((t) => t.e === atual)) $('eq').value = atual;
    const t = eqs.find((x) => x.e === $('eq').value);
    if (!t) {
      $('doc').innerHTML =
        '<p class="vazio">' + (un ? 'Esta unidade não tem equipe com indicadores neste mês.' : 'Escolha a unidade e a equipe.') + '</p>';
      return;
    }
    const E = { ...escEquipe(t), ref: OPC.ref };
    const quando = new Date();
    $('doc').innerHTML =
      '<div class="capa"><img src="/img/painelaps.svg" alt=""><div><div class="org">Painel APS · Secretaria de Saúde de Cajamar</div><h1>Ficha da equipe</h1></div></div>' +
      '<dl class="meta"><div><dt>Equipe</dt><dd>' +
      esc(t.e) +
      '</dd></div><div><dt>Unidade</dt><dd>' +
      esc(t.u) +
      (t.tipo ? ' · ' + esc(t.tipo) : '') +
      '</dd></div><div><dt>Competência</dt><dd>' +
      esc(mesLongo(comp)) +
      (TARDIAS.has(comp) ? '<br>coletada depois do fechamento (estimativa em C2 a C7, CVAT e CR2 a CR4)' : '') +
      '</dd></div><div><dt>Emitido em</dt><dd>' +
      quando.toLocaleDateString('pt-BR') +
      ' às ' +
      quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
      (USUARIO ? '<br>por ' + esc(USUARIO.nome) : '') +
      '</dd></div></dl>' +
      sintese(comp, t, E) +
      secAgenda(t) +
      '<h2>Indicadores do cofinanciamento federal</h2>' +
      legEnt(E) +
      (corpoEscopo(comp, E, []) || '<p class="vazio">Sem indicadores nesta competência.</p>') +
      NOTA_SERIE() +
      '<div class="rodadoc"><b>Como ler este documento.</b> Os números são totais coletados do PEC e-SUS e calculados pelo Painel APS; servem ao acompanhamento da gestão e não substituem os resultados oficiais do Ministério da Saúde. Os indicadores são da equipe; a agenda é dos profissionais ligados a ela na agenda do PEC, no mesmo mês.</div>';
    document.title = 'Ficha da equipe · ' + t.e + ' · ' + comp;
    try {
      history.replaceState(null, '', '?' + new URLSearchParams({ comp, un, eq: t.e }));
    } catch (_) {}
  }

  async function atualizar() {
    $('doc').innerHTML = '<p class="vazio"><span class="carr">Carregando…</span></p>';
    OPC.pers = $('opPers').checked;
    OPC.serie = $('opSerie').checked;
    await carregar($('comp').value);
    const uns = unidadesDe($('comp').value),
      atual = $('un').value;
    $('un').innerHTML = '<option value="">Escolha…</option>' + uns.map((u) => '<option>' + esc(u) + '</option>').join('');
    if (uns.includes(atual)) $('un').value = atual;
    desenhar();
  }

  async function iniciar() {
    try {
      const e = await busca('/api/v1/auth/eu');
      if (e.status === 401) return location.replace('/entrar');
      if (e.ok) USUARIO = (await e.json()).usuario || null;
      const r = await busca('/api/v1/competencias');
      const lista = r.ok ? (await r.json()).competencias || [] : [];
      COMPS = lista
        .map((c) => c.competencia)
        .filter((c) => /^\d{4}-\d{2}$/.test(c))
        .sort()
        .reverse();
      TARDIAS = new Set(lista.filter((c) => coletaTardia(c.competencia, c.ultimaColetaEm)).map((c) => c.competencia));
    } catch (_) {}
    if (!COMPS.length) {
      $('doc').innerHTML = '<p class="vazio">Ainda não há coletas.</p>';
      return;
    }
    const q = new URLSearchParams(location.search);
    $('comp').innerHTML = COMPS.map((c) => '<option value="' + c + '">' + mesLongo(c) + '</option>').join('');
    if (COMPS.includes(q.get('comp'))) $('comp').value = q.get('comp');
    // As opções valem desde a primeira carga: a persistência precisa dos meses anteriores.
    OPC.pers = $('opPers').checked;
    OPC.serie = $('opSerie').checked;
    await carregar($('comp').value);
    const uns = unidadesDe($('comp').value);
    $('un').innerHTML = '<option value="">Escolha…</option>' + uns.map((u) => '<option>' + esc(u) + '</option>').join('');
    if (uns.includes(q.get('un'))) {
      $('un').value = q.get('un');
      const eqs = equipesDe($('comp').value, q.get('un'));
      $('eq').innerHTML = eqs.map((t) => '<option>' + esc(t.e) + '</option>').join('');
      if (eqs.some((t) => t.e === q.get('eq'))) $('eq').value = q.get('eq');
    }
    desenhar();
    $('comp').onchange = atualizar;
    $('un').onchange = () => {
      $('eq').innerHTML = '';
      desenhar();
    };
    $('eq').onchange = desenhar;
    $('opRef').onchange = desenhar;
    $('opPers').onchange = $('opSerie').onchange = atualizar;
    $('imprimir').onclick = () => window.print();
  }
  iniciar();
})();
