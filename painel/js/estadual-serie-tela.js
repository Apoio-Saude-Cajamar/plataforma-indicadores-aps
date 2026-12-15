// Tela da série histórica do cofinanciamento estadual: filtros livres, um gráfico por indicador, tabela e lançamento por mês ou ano.
// Usa LANC e VAC (carregados pela página), R (estadual-regras.js), esc (sessao.js) e ESTADUAL_SERIE (estadual-serie.js).
(function () {
  const S = window.ESTADUAL_SERIE,
    el = (id) => document.getElementById(id);
  const CHAVE = 'painelaps.estadual.serie';
  const hoje = new Date(),
    anoAtual = hoje.getFullYear();
  const mesAtual = anoAtual + '-' + String(hoje.getMonth() + 1).padStart(2, '0');
  // Seleção: indicadores, granularidade e intervalo. Guardada no navegador para a próxima visita.
  let sel = { inds: ['polio', 'penta', 'pneumo', 'triplice'], gran: 'q', de: anoAtual - 1 + '-01', ate: anoAtual + '-12' };
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (g && Array.isArray(g.inds) && ['m', 'q', 'a'].includes(g.gran) && S.tipoDe(g.de) === 'm' && S.tipoDe(g.ate) === 'm')
      sel = { inds: g.inds.filter((i) => S.INDICADORES.some((x) => x.id === i)), gran: g.gran, de: g.de, ate: g.ate };
  } catch (_) {
    /* sem armazenamento: vale o padrão */
  }
  const guardar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(sel));
    } catch (_) {
      /* sem armazenamento */
    }
  };
  const GRAN = { m: 'Mensal', q: 'Quadrimestral', a: 'Anual' };
  const MARCA = { pec: 'est.', parcial: 'parcial', calculado: 'calc.' };

  function filtros() {
    el('s-inds').innerHTML =
      S.INDICADORES.map(
        (i) =>
          '<button type="button" class="chip" data-i="' +
          i.id +
          '" aria-pressed="' +
          sel.inds.includes(i.id) +
          '" title="' +
          esc(i.nome) +
          '">' +
          esc(i.curto) +
          '</button>',
      ).join('') +
      '<button type="button" class="chip leve" data-i="*">Todos</button><button type="button" class="chip leve" data-i="">Nenhum</button>';
    el('s-gran').innerHTML = Object.keys(GRAN)
      .map((g) => '<button type="button" class="chip" data-g="' + g + '" aria-pressed="' + (sel.gran === g) + '">' + GRAN[g] + '</button>')
      .join('');
    el('s-de').value = sel.de;
    el('s-ate').value = sel.ate;
  }
  // Um gráfico pequeno por indicador (cada um na sua escala, sem dois eixos). Ponto vazado = estimativa ou período incompleto.
  function grafico(ind, linhas, k) {
    const pts = linhas.map((l, i) => ({ i, p: l.periodo, c: l.celulas[k] })).filter((x) => x.c && typeof x.c.valor === 'number');
    const cab = '<h3>' + esc(ind.nome) + '</h3>';
    if (!pts.length) return '<div class="mini">' + cab + '<p class="vazio">Sem dado no intervalo, nesta granularidade.</p></div>';
    const W = 440,
      H = 150,
      ml = 42,
      mr = 58,
      mt = 14,
      mb = 26;
    const vs = pts.map((x) => x.c.valor);
    let lo = Math.min(...vs),
      hi = Math.max(...vs);
    if (ind.un === 'n' || ind.un === 'sn') lo = 0;
    if (hi === lo) ((hi = hi + 1), (lo = Math.max(0, lo - 1)));
    const folga = (hi - lo) * 0.12;
    hi += folga;
    lo = ind.un === 'n' || ind.un === 'sn' ? 0 : Math.max(0, lo - folga);
    const n = linhas.length,
      x = (i) => ml + (n === 1 ? (W - ml - mr) / 2 : (i * (W - ml - mr)) / (n - 1)),
      y = (v) => mt + (1 - (v - lo) / (hi - lo)) * (H - mt - mb);
    const f = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: ind.un === 'taxa' ? 2 : 1 });
    // A linha se interrompe onde falta dado.
    let d = '',
      ant = null;
    for (const q of pts) {
      d += (ant !== null && q.i === ant + 1 ? 'L' : 'M') + x(q.i).toFixed(1) + ' ' + y(q.c.valor).toFixed(1);
      ant = q.i;
    }
    const passo = Math.max(1, Math.ceil(n / 6));
    const eixo = linhas
      .map((l, i) =>
        (i % passo === 0 && n - 1 - i >= passo / 2) || i === n - 1
          ? '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" class="ex">' + esc(S.curto(l.periodo)) + '</text>'
          : '',
      )
      .join('');
    const ult = pts[pts.length - 1];
    const marcas = pts
      .map((q) => {
        const cheio = q.c.origem === 'lancado' || (q.c.origem === 'calculado' && !q.c.pec);
        return (
          '<g><circle cx="' +
          x(q.i).toFixed(1) +
          '" cy="' +
          y(q.c.valor).toFixed(1) +
          '" r="4.5" class="' +
          (cheio ? 'pt' : 'pt oco') +
          '"/><circle cx="' +
          x(q.i).toFixed(1) +
          '" cy="' +
          y(q.c.valor).toFixed(1) +
          '" r="13" class="alvo"><title>' +
          esc(S.nome(q.p) + ': ' + S.texto(ind, q.c) + ' · ' + S.origem(q.c)) +
          '</title></circle></g>'
        );
      })
      .join('');
    return (
      '<div class="mini">' +
      cab +
      '<svg viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(ind.nome + ': ' + pts.length + ' períodos com dado; último, ' + S.nome(ult.p) + ', ' + S.texto(ind, ult.c)) +
      '">' +
      [hi - folga, lo]
        .map(
          (v) =>
            '<line x1="' +
            ml +
            '" x2="' +
            (W - mr) +
            '" y1="' +
            y(v).toFixed(1) +
            '" y2="' +
            y(v).toFixed(1) +
            '" class="gr"/><text x="' +
            (ml - 8) +
            '" y="' +
            (y(v) + 4).toFixed(1) +
            '" text-anchor="end" class="ex">' +
            f(v) +
            '</text>',
        )
        .join('') +
      '<path d="' +
      d +
      '" class="ln"/>' +
      marcas +
      '<text x="' +
      (x(ult.i) + 10).toFixed(1) +
      '" y="' +
      (y(ult.c.valor) + 4).toFixed(1) +
      '" class="rot">' +
      esc(f(ult.c.valor) + (ind.un === '%' ? '%' : '')) +
      '</text>' +
      eixo +
      '</svg></div>'
    );
  }
  function desenhar() {
    filtros();
    const todos = S.INDICADORES.filter((i) => sel.inds.includes(i.id)),
      inds = todos.filter((i) => i.gran.includes(sel.gran)),
      pers = S.periodos(sel.de, sel.ate, sel.gran);
    const aviso = el('s-aviso');
    if (!todos.length || !pers.length) {
      el('s-graf').innerHTML = '';
      el('s-tab').innerHTML = '';
      aviso.textContent = !todos.length ? 'Escolha ao menos um indicador.' : 'O mês inicial precisa ser anterior ou igual ao final.';
      return;
    }
    const fora = todos.filter((i) => !i.gran.includes(sel.gran));
    aviso.textContent = fora.length
      ? 'Sem leitura ' +
        GRAN[sel.gran].toLowerCase() +
        ': ' +
        fora.map((i) => i.nome).join('; ') +
        '. ' +
        (sel.gran === 'm' ? 'Esses indicadores só existem por quadrimestre ou ano.' : 'Esses indicadores só existem por ano.')
      : '';
    const ctx = { mapa: S.indexar(LANC), vigentes: LANC, vac: VAC, DEF: R.DEF };
    // Indicadores sem nenhum dado no intervalo não ganham gráfico nem coluna: são só citados no aviso.
    const bruto = S.serie(inds, pers, ctx);
    const temDado = (c) => !!c && (typeof c.valor === 'number' || typeof c.num === 'number');
    const cols = inds.map((_, k) => k).filter((k) => bruto.some((l) => temDado(l.celulas[k])));
    const vazios = inds.filter((_, k) => !cols.includes(k));
    if (vazios.length)
      aviso.textContent =
        (aviso.textContent ? aviso.textContent + ' ' : '') +
        'Sem dado ' +
        GRAN[sel.gran].toLowerCase() +
        ' no intervalo: ' +
        vazios.map((i) => i.curto).join(', ') +
        '.';
    const usados = cols.map((k) => inds[k]),
      linhas = bruto.map((l) => ({ periodo: l.periodo, celulas: cols.map((k) => l.celulas[k]) }));
    el('s-graf').innerHTML = usados.map((ind, k) => grafico(ind, linhas, k)).join('');
    // A tabela começa no primeiro período com dado e termina no último; os vazios do meio ficam, para mostrar a falha.
    const tem = linhas.map((l) => l.celulas.some(temDado));
    const ini = tem.indexOf(true),
      fim = tem.lastIndexOf(true);
    if (ini < 0) {
      el('s-tab').innerHTML = '';
      return;
    }
    const corte = linhas.slice(ini, fim + 1);
    if (corte.length < linhas.length)
      aviso.textContent =
        (aviso.textContent ? aviso.textContent + ' ' : '') +
        'A tabela mostra de ' +
        S.nome(corte[0].periodo) +
        ' a ' +
        S.nome(corte[corte.length - 1].periodo) +
        ': fora disso não há dado.';
    el('s-tab').innerHTML =
      '<thead><tr><th>Período</th>' +
      usados.map((i) => '<th class="n" title="' + esc(i.nome) + '">' + esc(i.curto) + '</th>').join('') +
      '</tr></thead><tbody>' +
      corte
        .map(
          (l) =>
            '<tr><td class="per" title="' +
            esc(S.nome(l.periodo)) +
            '">' +
            esc(sel.gran === 'q' ? S.curto(l.periodo) : S.nome(l.periodo)) +
            '</td>' +
            l.celulas
              .map((c, k) => {
                const ind = usados[k];
                const det = c && typeof c.num === 'number' && typeof c.den === 'number' && c.origem !== 'pec';
                return (
                  '<td class="n" title="' +
                  esc(S.origem(c)) +
                  '">' +
                  esc(S.texto(ind, c)) +
                  (c && MARCA[c.origem === 'calculado' && c.pec ? 'pec' : c.origem]
                    ? ' <span class="mk">' + MARCA[c.origem === 'calculado' && c.pec ? 'pec' : c.origem] + '</span>'
                    : '') +
                  (det
                    ? '<small>' +
                      c.num.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) +
                      ' de ' +
                      c.den.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) +
                      '</small>'
                    : '') +
                  '</td>'
                );
              })
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody>';
  }
  // ---------- Eventos dos filtros ----------
  el('s-inds').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const i = b.dataset.i;
    if (i === '*') sel.inds = S.INDICADORES.map((x) => x.id);
    else if (i === '') sel.inds = [];
    else sel.inds = sel.inds.includes(i) ? sel.inds.filter((x) => x !== i) : sel.inds.concat(i);
    guardar();
    desenhar();
  });
  el('s-gran').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sel.gran = b.dataset.g;
    guardar();
    desenhar();
  });
  for (const k of ['de', 'ate'])
    el('s-' + k).addEventListener('change', (e) => {
      if (S.tipoDe(e.target.value) !== 'm') return;
      sel[k] = e.target.value;
      guardar();
      desenhar();
    });
  el('s-atalhos').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.a;
    if (a === '12') {
      const d = new Date(anoAtual, hoje.getMonth() - 11, 1);
      sel.de = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      sel.ate = mesAtual;
    } else if (a === 'ano') ((sel.de = anoAtual + '-01'), (sel.ate = anoAtual + '-12'));
    else if (a === '2') ((sel.de = anoAtual - 1 + '-01'), (sel.ate = anoAtual + '-12'));
    else ((sel.de = anoAtual - 4 + '-01'), (sel.ate = anoAtual + '-12'));
    guardar();
    desenhar();
  });

  // ---------- Lançamento por mês ou por ano ----------
  // O quadrimestre não é lançado aqui: ele vem do valor oficial lançado para a parcela ou é calculado dos meses.
  const LANCAVEIS = S.INDICADORES.filter((i) => i.id !== 'liraa');
  el('sl-item').innerHTML = LANCAVEIS.map((i) => '<option value="' + i.id + '">' + esc(i.nome) + '</option>').join('');
  el('sl-mes').value = mesAtual;
  el('sl-ano').value = anoAtual;
  const nv = (v) => {
    v = String(v).trim().replace('%', '').replace(',', '.');
    return v === '' ? null : Number(v);
  };
  function campos() {
    const ind = LANCAVEIS.find((i) => i.id === el('sl-item').value),
      soAno = !ind.gran.includes('m');
    el('sl-tipo').querySelector('[value=m]').disabled = soAno;
    if (soAno) el('sl-tipo').value = 'a';
    const mes = el('sl-tipo').value === 'm';
    el('sl-l-mes').hidden = !mes;
    el('sl-l-ano').hidden = mes;
    el('sl-l-num').hidden = el('sl-l-den').hidden = !ind.num;
    el('sl-r-num').textContent = ind.num || '';
    el('sl-r-den').textContent = ind.den || '';
    el('sl-r-valor').textContent =
      ind.un === '%' ? 'Valor (%)' : ind.un === 'taxa' ? 'Taxa por mil nascidos vivos' : 'Número de óbitos maternos no período';
    el('sl-dica').textContent = ind.num
      ? 'Com numerador e denominador, o valor é calculado e os meses podem ser somados em quadrimestre e ano. Só com o valor, o Painel mostra o que foi lançado, sem recalcular.'
      : ind.agreg === 'media'
        ? 'O quadrimestre e o ano são a média dos meses lançados.'
        : ind.agreg === 'soma'
          ? 'O quadrimestre e o ano são a soma dos meses lançados.'
          : 'Indicador anual: lance o valor do ano.';
    calc();
  }
  function calc() {
    const ind = LANCAVEIS.find((i) => i.id === el('sl-item').value),
      n = nv(el('sl-num').value),
      d = nv(el('sl-den').value);
    const auto = !!ind.num && n !== null && d !== null && isFinite(n) && isFinite(d) && d > 0;
    el('sl-valor').readOnly = auto;
    if (auto) el('sl-valor').value = String(+((n / d) * ind.fator).toFixed(2)).replace('.', ',');
  }
  for (const id of ['sl-item', 'sl-tipo']) el(id).addEventListener('change', campos);
  for (const id of ['sl-num', 'sl-den']) el(id).addEventListener('input', calc);
  campos();
  el('sl-f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = el('sl-msg'),
      erro = (t, foco) => {
        m.className = 'msg er';
        m.textContent = t;
        if (foco) el(foco).focus();
      };
    m.className = 'msg';
    m.textContent = '';
    const ind = LANCAVEIS.find((i) => i.id === el('sl-item').value),
      mes = el('sl-tipo').value === 'm';
    const periodo = mes ? el('sl-mes').value : String(el('sl-ano').value).trim();
    if (S.tipoDe(periodo) !== (mes ? 'm' : 'a'))
      return erro(mes ? 'Escolha o mês.' : 'Informe o ano com quatro algarismos.', mes ? 'sl-mes' : 'sl-ano');
    const corpo = { item: ind.id, periodo, valor: nv(el('sl-valor').value), obs: el('sl-obs').value };
    if (ind.num) ((corpo.numerador = nv(el('sl-num').value)), (corpo.denominador = nv(el('sl-den').value)));
    for (const k of ['valor', 'numerador', 'denominador'])
      if (corpo[k] != null && (!isFinite(corpo[k]) || corpo[k] < 0))
        return erro('Use número igual ou maior que zero.', 'sl-' + (k === 'valor' ? 'valor' : k.slice(0, 3)));
    if (ind.num && (corpo.numerador === null) !== (corpo.denominador === null))
      return erro('Informe o numerador e o denominador juntos, ou nenhum dos dois.', 'sl-num');
    if (corpo.denominador === 0) return erro('O denominador não pode ser zero.', 'sl-den');
    if (corpo.valor === null) return erro('Informe o valor.', 'sl-valor');
    try {
      const r = await fetch('/api/v1/estadual/lancamentos', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(corpo),
      });
      if (r.status === 403) return erro('Seu perfil só permite consulta. Peça a um administrador ou gestor para lançar.');
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        return erro(j.erro || j.mensagem || 'Não foi possível lançar. Tente de novo.');
      }
      m.className = 'msg ok';
      m.textContent = 'Lançado: ' + ind.nome + ', ' + S.nome(periodo) + '.';
      for (const i of ['sl-valor', 'sl-num', 'sl-den', 'sl-obs']) el(i).value = '';
      calc();
      await carregar();
    } catch (_) {
      erro('Sem conexão com o Painel. Tente de novo.');
    }
  });
  window.desenharSerie = desenhar;
})();
