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
  let sel = {
    inds: S.INDICADORES.map((i) => i.id),
    gran: 'q',
    de: anoAtual - 1 + '-01',
    ate: anoAtual + '-12',
    vista: 'resumo',
    aberto: null,
    anos: false,
  };
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (g && Array.isArray(g.inds) && ['m', 'q', 'a'].includes(g.gran) && S.tipoDe(g.de) === 'm' && S.tipoDe(g.ate) === 'm')
      sel = {
        ...sel,
        inds: g.inds.filter((i) => S.INDICADORES.some((x) => x.id === i)),
        gran: g.gran,
        de: g.de,
        ate: g.ate,
        vista: ['resumo', 'mapa', 'tabela'].includes(g.vista) ? g.vista : 'resumo',
      };
  } catch (_) {
    /* sem armazenamento: vale o padrão */
  }
  const guardar = () => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ inds: sel.inds, gran: sel.gran, de: sel.de, ate: sel.ate, vista: sel.vista }));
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
    for (const b of el('s-vista').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === sel.vista);
    el('s-de').value = sel.de;
    el('s-ate').value = sel.ate;
  }
  const SIT = {
    ok: { rot: 'Na meta', m: '✓' },
    atencao: { rot: 'Atenção', m: '!' },
    fora: { rot: 'Fora da meta', m: '▼' },
  };
  // Texto da referência, com os endereços https transformados em links.
  const comLinks = (t) =>
    esc(t).replace(
      /https:\/\/[^\s<)"']+/g,
      (u) => '<a class="lk" href="' + u + '" target="_blank" rel="noopener">' + u.replace(/^https:\/\//, '').replace(/\/$/, '') + '</a>',
    );
  function blocoRefs(av) {
    const rs = S.referencias(av);
    if (!rs.length) return '<p class="nota">Sem referência registrada para estes valores.</p>';
    return (
      '<details class="refs" open><summary>Referência dos valores</summary><ul>' +
      rs
        .map(
          (r) =>
            '<li>' +
            comLinks(r.texto) +
            ' <small>(' +
            (r.de === r.ate ? esc(S.curto(r.de)) : esc(S.curto(r.de)) + ' a ' + esc(S.curto(r.ate))) +
            ')</small></li>',
        )
        .join('') +
      '</ul></details>'
    );
  }
  const linkF = (f) => '<a class="lk" href="' + f.url + '" target="_blank" rel="noopener">' + esc(f.rot) + '</a>';
  // Onde obter o dado do indicador: links das fontes públicas.
  function blocoFontes(ind) {
    const fs = S.fontes(ind.id);
    return fs.length ? '<p class="fontes-ind"><b>Onde obter:</b> ' + fs.map(linkF).join(' · ') + '</p>' : '';
  }
  const nf = (v, c) => v.toLocaleString('pt-BR', { maximumFractionDigits: c });
  const temDado = (x) => !!x.c && typeof x.c.valor === 'number';
  const selo = (sit, ind) =>
    sit
      ? '<span class="sit s-' +
        sit +
        '">' +
        SIT[sit].m +
        ' ' +
        (ind.zero ? (sit === 'ok' ? 'Sem óbito' : 'Houve óbito') : SIT[sit].rot) +
        '</span>'
      : '<span class="sit s-nd">Sem referência</span>';
  // Tendência em miniatura: linha (ou barras, nas contagens) com a referência tracejada.
  function mini(ind, av) {
    const pts = av.map((x, i) => ({ i, x })).filter((q) => temDado(q.x));
    if (!pts.length) return '';
    const W = 170,
      H = 40,
      ref = av[av.length - 1].ref || (av.find((x) => x.ref) || {}).ref;
    const vs = pts.map((q) => q.x.c.valor).concat(ref ? [ref.v] : []);
    const cont = ind.un === 'n' || ind.un === 'sn';
    let lo = cont ? 0 : Math.min(...vs),
      hi = Math.max(...vs);
    if (hi === lo) hi = lo + 1;
    const n = av.length,
      px = (i) => 5 + (n === 1 ? (W - 10) / 2 : (i * (W - 10)) / (n - 1)),
      py = (v) => 5 + (1 - (v - lo) / (hi - lo)) * (H - 10);
    let corpo;
    if (ind.un === 'sn' && pts.every((q) => q.x.c.esperados == null)) {
      // Realizado ou não em cada período: uma marca por período, no lugar de barras.
      corpo = pts
        .map(
          (q) =>
            '<text x="' +
            px(q.i).toFixed(1) +
            '" y="' +
            (H / 2 + 5) +
            '" text-anchor="middle" class="' +
            (q.x.c.valor ? 'mk-ok' : 'mk-no') +
            '">' +
            (q.x.c.valor ? '✓' : '✕') +
            '</text>',
        )
        .join('');
    } else if (cont) {
      const l = Math.max(2, Math.min(10, (W - 10) / n - 2));
      corpo = pts
        .map(
          (q) =>
            '<rect x="' +
            (px(q.i) - l / 2).toFixed(1) +
            '" y="' +
            py(q.x.c.valor).toFixed(1) +
            '" width="' +
            l.toFixed(1) +
            '" height="' +
            Math.max(1.5, H - 5 - py(q.x.c.valor)).toFixed(1) +
            '" class="br"/>',
        )
        .join('');
    } else {
      let d = '',
        ant = null;
      for (const q of pts) {
        d += (ant !== null && q.i === ant + 1 ? 'L' : 'M') + px(q.i).toFixed(1) + ' ' + py(q.x.c.valor).toFixed(1);
        ant = q.i;
      }
      const u = pts[pts.length - 1];
      corpo =
        '<path d="' +
        d +
        '" class="ln"/><circle cx="' +
        px(u.i).toFixed(1) +
        '" cy="' +
        py(u.x.c.valor).toFixed(1) +
        '" r="4" class="pt"/>';
    }
    return (
      '<svg class="spark" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" width="' +
      W +
      '" height="' +
      H +
      '" aria-hidden="true">' +
      (ref && !cont ? '<line x1="0" x2="' + W + '" y1="' + py(ref.v).toFixed(1) + '" y2="' + py(ref.v).toFixed(1) + '" class="rf"/>' : '') +
      corpo +
      '</svg>'
    );
  }
  // Gráfico detalhado de um indicador: linha com a referência, barras nas contagens, ou um traço por ano (mesmos meses sobrepostos).
  function detalhe(ind, av, ctx) {
    const W = 760,
      H = 240,
      ml = 48,
      mr = 96,
      mt = 16,
      mb = 30;
    const cont = ind.un === 'n' || ind.un === 'sn',
      casas = ind.un === 'taxa' ? 2 : 1,
      suf = ind.un === '%' ? '%' : '';
    const anos = [...new Set(av.map((x) => x.periodo.slice(0, 4)))];
    const porAno = sel.anos && sel.gran === 'm' && anos.length > 1 && !cont;
    // Séries: uma só, ou uma por ano com os doze meses no eixo.
    const series = porAno ? anos.map((a) => ({ nome: a, pts: S.avaliada(ind, S.mesesDe(a), ctx) })) : [{ nome: '', pts: av }];
    const n = series[0].pts.length;
    const ref = av[av.length - 1].ref || (av.find((x) => x.ref) || {}).ref;
    const vs = series.flatMap((s) => s.pts.filter(temDado).map((x) => x.c.valor)).concat(ref && !cont ? [ref.v] : []);
    if (!vs.length) return '<p class="vazio">Sem dado no intervalo.</p>';
    let lo = cont ? 0 : Math.min(...vs),
      hi = Math.max(...vs);
    if (hi === lo) hi = lo + 1;
    const folga = (hi - lo) * 0.1;
    hi += folga;
    lo = cont ? 0 : Math.max(0, lo - folga);
    const px = (i) => ml + (n === 1 ? (W - ml - mr) / 2 : (i * (W - ml - mr)) / (n - 1)),
      py = (v) => mt + (1 - (v - lo) / (hi - lo)) * (H - mt - mb);
    const passo = Math.max(1, Math.ceil(n / 12));
    const rotX = (x, i) => (porAno ? S.MESES[i].slice(0, 3) : S.curto(x.periodo));
    let h = '';
    for (const v of [hi - folga, lo])
      h +=
        '<line x1="' +
        ml +
        '" x2="' +
        (W - mr) +
        '" y1="' +
        py(v).toFixed(1) +
        '" y2="' +
        py(v).toFixed(1) +
        '" class="gr"/><text x="' +
        (ml - 8) +
        '" y="' +
        (py(v) + 4).toFixed(1) +
        '" text-anchor="end" class="ex">' +
        nf(v, casas) +
        '</text>';
    series[0].pts.forEach((x, i) => {
      if ((i % passo === 0 && n - 1 - i > passo / 2) || i === n - 1)
        h += '<text x="' + px(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" class="ex">' + esc(rotX(x, i)) + '</text>';
    });
    if (ref && !cont)
      h +=
        '<line x1="' +
        ml +
        '" x2="' +
        (W - mr) +
        '" y1="' +
        py(ref.v).toFixed(1) +
        '" y2="' +
        py(ref.v).toFixed(1) +
        '" class="rf"/><text x="' +
        (W - mr + 8) +
        '" y="' +
        (py(ref.v) + 4).toFixed(1) +
        '" class="ex">' +
        esc((ind.meta ? 'meta ' : 'média est. ') + nf(ref.v, casas) + suf) +
        '</text>';
    const dica = (s, x) =>
      '<title>' +
      esc(
        (s.nome && porAno ? S.nome(x.periodo) : S.nome(x.periodo)) +
          ': ' +
          S.texto(ind, x.c) +
          ' · ' +
          S.origem(x.c) +
          (x.sit ? ' · ' + SIT[x.sit].rot.toLowerCase() : ''),
      ) +
      '</title>';
    series.forEach((s, k) => {
      const atual = k === series.length - 1,
        cls = atual ? '' : ' ctx' + Math.min(2, series.length - 1 - k);
      const pts = s.pts.map((x, i) => ({ i, x })).filter((q) => temDado(q.x));
      if (!pts.length) return;
      if (cont) {
        const l = Math.max(4, Math.min(24, (W - ml - mr) / n - 4));
        for (const q of pts)
          h +=
            '<rect x="' +
            (px(q.i) - l / 2).toFixed(1) +
            '" y="' +
            py(q.x.c.valor).toFixed(1) +
            '" width="' +
            l.toFixed(1) +
            '" height="' +
            Math.max(2, H - mb - py(q.x.c.valor)).toFixed(1) +
            '" rx="3" class="br">' +
            dica(s, q.x) +
            '</rect>';
        return;
      }
      let d = '',
        ant = null;
      for (const q of pts) {
        d += (ant !== null && q.i === ant + 1 ? 'L' : 'M') + px(q.i).toFixed(1) + ' ' + py(q.x.c.valor).toFixed(1);
        ant = q.i;
      }
      h += '<path d="' + d + '" class="ln' + cls + '"/>';
      for (const q of pts) {
        const cheio = q.x.c.origem === 'lancado' || (q.x.c.origem === 'calculado' && !q.x.c.pec);
        h +=
          '<circle cx="' +
          px(q.i).toFixed(1) +
          '" cy="' +
          py(q.x.c.valor).toFixed(1) +
          '" r="4.5" class="pt' +
          (cheio ? '' : ' oco') +
          cls +
          '"/><circle cx="' +
          px(q.i).toFixed(1) +
          '" cy="' +
          py(q.x.c.valor).toFixed(1) +
          '" r="13" class="alvo">' +
          dica(s, q.x) +
          '</circle>';
      }
      const u = pts[pts.length - 1];
      h +=
        '<text x="' +
        (px(u.i) + 10).toFixed(1) +
        '" y="' +
        (py(u.x.c.valor) + 4).toFixed(1) +
        '" class="' +
        (atual ? 'rot' : 'ex') +
        '">' +
        esc((porAno ? s.nome + ': ' : '') + nf(u.x.c.valor, casas) + suf) +
        '</text>';
    });
    const podeAnos = sel.gran === 'm' && anos.length > 1 && !cont;
    return (
      (podeAnos
        ? '<p class="op"><button type="button" class="chip leve" data-anos aria-pressed="' +
          !!sel.anos +
          '">Sobrepor os anos (mesmos meses)</button></p>'
        : '') +
      '<svg class="det" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(ind.nome + ', ' + GRAN[sel.gran].toLowerCase() + (ref ? ', com ' + ref.rot : '')) +
      '">' +
      h +
      '</svg>'
    );
  }
  function variacao(ind, a, b) {
    if (!a || !b || ind.un === 'sn') return '—';
    const d = a.c.valor - b.c.valor,
      un = ind.un === '%' ? ' p.p.' : '';
    if (Math.abs(d) < 0.05) return '= estável';
    return (d > 0 ? '▲ ' : '▼ ') + nf(Math.abs(d), ind.un === 'taxa' ? 2 : 1) + un;
  }
  function vistaResumo(usados, avs, ctx) {
    return (
      '<div class="tab"><table class="resumo"><thead><tr><th>Indicador</th><th>Tendência no intervalo</th><th class="n">Último valor</th><th class="n">Variação</th><th>Situação</th></tr></thead><tbody>' +
      usados
        .map((ind, k) => {
          const com = avs[k].filter(temDado),
            u = com[com.length - 1],
            a = com[com.length - 2],
            aberto = sel.aberto === ind.id;
          return (
            '<tr class="lin' +
            (aberto ? ' ab' : '') +
            '"><td><button type="button" class="exp" data-ab="' +
            ind.id +
            '" aria-expanded="' +
            aberto +
            '">' +
            (aberto ? '▾ ' : '▸ ') +
            esc(ind.nome) +
            '</button>' +
            (u.ref ? '<small>' + esc(u.ref.rot) + '</small>' : '') +
            '</td><td>' +
            mini(ind, avs[k]) +
            '</td><td class="n" title="' +
            esc(S.origem(u.c)) +
            '">' +
            esc(S.texto(ind, u.c)) +
            (MARCA[u.c.origem === 'calculado' && u.c.pec ? 'pec' : u.c.origem]
              ? ' <span class="mk">' + MARCA[u.c.origem === 'calculado' && u.c.pec ? 'pec' : u.c.origem] + '</span>'
              : '') +
            '<small>' +
            esc(S.curto(u.periodo)) +
            '</small></td><td class="n">' +
            esc(variacao(ind, u, a)) +
            (a && ind.un !== 'sn'
              ? '<small>sobre ' +
                esc(S.curto(a.periodo)) +
                (u.c.origem === 'parcial' && ind.agreg === 'soma' ? ' (não comparável: período incompleto)' : '') +
                '</small>'
              : '') +
            '</td><td>' +
            selo(u.sit, ind) +
            (u.c.origem === 'parcial' ? '<small>período incompleto: ' + u.c.n + ' de ' + u.c.esperados + '</small>' : '') +
            '</td></tr>' +
            (aberto
              ? '<tr class="detl"><td colspan="5">' + detalhe(ind, avs[k], ctx) + blocoFontes(ind) + blocoRefs(avs[k]) + '</td></tr>'
              : '')
          );
        })
        .join('') +
      '</tbody></table></div><p class="nota">Clique em um indicador para abrir o gráfico. Linha tracejada: meta ou média estadual. "Atenção": dentro da meta, mas a até 2% dela ou piorando há três períodos seguidos.</p>'
    );
  }
  function vistaMapa(usados, avsT, persT) {
    // Começa no primeiro período com dado e termina no último.
    const tem = persT.map((_, i) => avsT.some((av) => temDado(av[i])));
    const ini = tem.indexOf(true),
      fim = tem.lastIndexOf(true) + 1;
    const pers = persT.slice(ini, fim),
      avs = avsT.map((av) => av.slice(ini, fim));
    return (
      '<div class="tab"><table class="mapa"><thead><tr><th>Indicador</th>' +
      pers.map((p) => '<th title="' + esc(S.nome(p)) + '">' + esc(S.curto(p)) + '</th>').join('') +
      '</tr></thead><tbody>' +
      usados
        .map(
          (ind, k) =>
            '<tr><th scope="row" title="' +
            esc(ind.nome) +
            '">' +
            esc(ind.curto) +
            '</th>' +
            avs[k]
              .map((x) =>
                temDado(x)
                  ? '<td class="s-' +
                    (x.sit || 'nd') +
                    '" title="' +
                    esc(
                      S.nome(x.periodo) +
                        ': ' +
                        S.texto(ind, x.c) +
                        ' · ' +
                        S.origem(x.c) +
                        (x.sit ? ' · ' + SIT[x.sit].rot.toLowerCase() : ''),
                    ) +
                    '">' +
                    (x.sit && x.sit !== 'ok' ? SIT[x.sit].m + ' ' : '') +
                    nf(x.c.valor, ind.un === 'taxa' ? 2 : ind.un === '%' ? 1 : 0) +
                    '</td>'
                  : '<td class="s-vz" title="' + esc(S.nome(x.periodo)) + ': sem dado">·</td>',
              )
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table></div><p class="nota"><span class="sit s-ok">✓ Na meta</span> <span class="sit s-atencao">! Atenção</span> <span class="sit s-fora">▼ Fora da meta</span> <span class="sit s-nd">Sem referência</span> · ponto: sem dado. Percentuais em %, mortalidade infantil por mil nascidos vivos, óbitos e LIRAa em número.</p>'
    );
  }
  function vistaTabela(usados, avs, pers) {
    const tem = pers.map((_, i) => avs.some((av) => temDado(av[i]) || (av[i].c && typeof av[i].c.num === 'number')));
    const ini = tem.indexOf(true),
      fim = tem.lastIndexOf(true);
    let h =
      '<div class="tab"><table class="serie"><thead><tr><th>Período</th>' +
      usados.map((i) => '<th class="n" title="' + esc(i.nome) + '">' + esc(i.curto) + '</th>').join('') +
      '</tr></thead><tbody>';
    for (let i = ini; i <= fim; i++) {
      h +=
        '<tr><td class="per" title="' + esc(S.nome(pers[i])) + '">' + esc(sel.gran === 'q' ? S.curto(pers[i]) : S.nome(pers[i])) + '</td>';
      usados.forEach((ind, k) => {
        const c = avs[k][i].c,
          m = c && MARCA[c.origem === 'calculado' && c.pec ? 'pec' : c.origem];
        const det = c && typeof c.num === 'number' && typeof c.den === 'number' && c.origem !== 'pec';
        h +=
          '<td class="n" title="' +
          esc(S.origem(c) + (c && c.refs && c.refs.length ? ' · Referência: ' + c.refs.join('; ') : '')) +
          '">' +
          esc(S.texto(ind, c)) +
          (m ? ' <span class="mk">' + m + '</span>' : '') +
          (det ? '<small>' + nf(c.num, 1) + ' de ' + nf(c.den, 1) + '</small>' : '') +
          '</td>';
      });
      h += '</tr>';
    }
    return (
      h +
      '</tbody></table></div><p class="nota">Marcas: <b>est.</b> estimativa pelas doses do PEC ÷ população-alvo proporcional ao período (não oficial); <b>calc.</b> calculado dos meses lançados; <b>parcial</b> faltam meses do período. Sem marca, é o valor lançado para o próprio período.</p>'
    );
  }
  function desenhar() {
    filtros();
    const todos = S.INDICADORES.filter((i) => sel.inds.includes(i.id)),
      inds = todos.filter((i) => i.gran.includes(sel.gran)),
      pers = S.periodos(sel.de, sel.ate, sel.gran);
    const aviso = el('s-aviso'),
      corpo = el('s-corpo');
    if (!todos.length || !pers.length) {
      corpo.innerHTML = '';
      aviso.textContent = !todos.length ? 'Escolha ao menos um indicador.' : 'O mês inicial precisa ser anterior ou igual ao final.';
      return;
    }
    const partes = [];
    const fora = todos.filter((i) => !i.gran.includes(sel.gran));
    if (fora.length)
      partes.push(
        'Sem leitura ' +
          GRAN[sel.gran].toLowerCase() +
          ': ' +
          fora.map((i) => i.curto).join(', ') +
          (sel.gran === 'm' ? ' (só por quadrimestre ou ano).' : ' (só por ano).'),
      );
    const ctx = { mapa: S.indexar(LANC), vigentes: LANC, vac: VAC, DEF: R.DEF };
    // Indicadores sem nenhum dado no intervalo são só citados no aviso.
    const tudo = inds.map((ind) => S.avaliada(ind, pers, ctx));
    const ks = inds.map((_, k) => k).filter((k) => tudo[k].some((x) => temDado(x) || (x.c && typeof x.c.num === 'number')));
    const vazios = inds.filter((_, k) => !ks.includes(k));
    if (vazios.length)
      partes.push('Sem dado ' + GRAN[sel.gran].toLowerCase() + ' no intervalo: ' + vazios.map((i) => i.curto).join(', ') + '.');
    aviso.textContent = partes.join(' ');
    const usados = ks.map((k) => inds[k]).filter((_, j) => tudo[ks[j]].some(temDado)),
      avs = ks.map((k) => tudo[k]).filter((av) => av.some(temDado));
    if (!usados.length) {
      corpo.innerHTML = '';
      return;
    }
    corpo.innerHTML =
      sel.vista === 'mapa'
        ? vistaMapa(usados, avs, pers)
        : sel.vista === 'tabela'
          ? vistaTabela(usados, avs, pers)
          : vistaResumo(usados, avs, ctx);
  }
  el('s-vista').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sel.vista = b.dataset.v;
    guardar();
    desenhar();
  });
  el('s-corpo').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.ab) sel.aberto = sel.aberto === b.dataset.ab ? null : b.dataset.ab;
    else if ('anos' in b.dataset) sel.anos = !sel.anos;
    else return;
    desenhar();
  });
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
      ind.un === '%' ? 'Valor (%)' : ind.un === 'taxa' ? 'Taxa por mil nascidos vivos' : 'Número de óbitos no período';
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
  // ---- Aba Projeções ----
  const nfx = (v, c) => v.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
  const mesesTxt = (l) => (l.length === 1 ? S.MESES[l[0]] : S.MESES[l[0]] + ' a ' + S.MESES[l[l.length - 1]]);
  function valorP(ind, v) {
    if (ind.un === '%') return nfx(v, 1) + '%';
    if (ind.un === 'taxa') return nfx(v, 2) + ' por mil';
    return nfx(v, Number.isInteger(v) ? 0 : 1);
  }
  function grafJanelas(js) {
    const W = 760,
      H = 230,
      ml = 44,
      mt = 26,
      mb = 46;
    const hi = Math.max(...js.map((j) => j.max)) * 1.15;
    const larg = (W - ml - 20) / js.length,
      bw = Math.min(90, larg * 0.55),
      py = (v) => mt + (1 - v / hi) * (H - mt - mb);
    let h = '';
    for (let g = 0; g <= 4; g++) {
      const v = (hi * g) / 4;
      h +=
        '<line x1="' +
        ml +
        '" x2="' +
        (W - 10) +
        '" y1="' +
        py(v).toFixed(1) +
        '" y2="' +
        py(v).toFixed(1) +
        '" class="gr"/><text x="' +
        (ml - 6) +
        '" y="' +
        (py(v) + 4).toFixed(1) +
        '" text-anchor="end" class="ex">' +
        nf(v, 0) +
        '</text>';
    }
    js.forEach((j, i) => {
      const cx = ml + larg * (i + 0.5),
        x = cx - bw / 2,
        y = py(j.taxa);
      h +=
        '<rect x="' +
        x.toFixed(1) +
        '" y="' +
        y.toFixed(1) +
        '" width="' +
        bw.toFixed(1) +
        '" height="' +
        (py(0) - y).toFixed(1) +
        '" rx="4" class="bj bj-' +
        j.estado +
        '"><title>' +
        esc(j.de + ' a ' + j.ate + ': ' + nfx(j.taxa, 2) + ' por mil') +
        '</title></rect>';
      if (j.max - j.min > 0.005)
        h +=
          '<line x1="' +
          cx.toFixed(1) +
          '" x2="' +
          cx.toFixed(1) +
          '" y1="' +
          py(j.max).toFixed(1) +
          '" y2="' +
          py(j.min).toFixed(1) +
          '" class="faixa"/><line x1="' +
          (cx - 7).toFixed(1) +
          '" x2="' +
          (cx + 7).toFixed(1) +
          '" y1="' +
          py(j.max).toFixed(1) +
          '" y2="' +
          py(j.max).toFixed(1) +
          '" class="faixa"/><line x1="' +
          (cx - 7).toFixed(1) +
          '" x2="' +
          (cx + 7).toFixed(1) +
          '" y1="' +
          py(j.min).toFixed(1) +
          '" y2="' +
          py(j.min).toFixed(1) +
          '" class="faixa"/>';
      h +=
        '<text x="' +
        cx.toFixed(1) +
        '" y="' +
        (py(j.max) - 7).toFixed(1) +
        '" text-anchor="middle" class="rot">' +
        nfx(j.taxa, 2) +
        '</text><text x="' +
        cx.toFixed(1) +
        '" y="' +
        (H - mb + 17) +
        '" text-anchor="middle" class="ex">' +
        j.de +
        ' a ' +
        j.ate +
        '</text><text x="' +
        cx.toFixed(1) +
        '" y="' +
        (H - mb + 32) +
        '" text-anchor="middle" class="ex">' +
        ESTADO[j.estado].curto +
        '</text>';
    });
    return (
      '<svg class="det" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="Mortalidade infantil por janela de três anos, por mil nascidos vivos">' +
      h +
      '</svg>'
    );
  }
  const ESTADO = {
    fechada: { rot: 'Dados fechados', curto: 'fechada', cls: 's-ok' },
    preliminar: { rot: 'Dados preliminares', curto: 'preliminar', cls: 's-atencao' },
    projecao: { rot: 'Projeção', curto: 'projeção', cls: 's-nd' },
  };
  function desenharProj() {
    const corpo = el('p-corpo');
    if (!corpo) return;
    const ctx = { mapa: S.indexar(LANC), vigentes: LANC, vac: VAC, DEF: R.DEF };
    const ano = S.ultimoAno(LANC);
    if (!ano) {
      corpo.innerHTML = '<p class="vazio">Sem valores mensais lançados. As projeções usam os meses lançados em "Lançar valores".</p>';
      return;
    }
    const linhas = S.INDICADORES.map((ind) => ({ ind, p: S.projecaoAno(ind, ano, ctx), ant: S.valor(ind, String(ano - 1), ctx) })).filter(
      (x) => x.p,
    );
    let h = '<h3>Fechamento de ' + ano + '</h3>';
    if (!linhas.length) h += '<p class="vazio">Nenhum indicador tem meses de ' + ano + ' e histórico suficientes para projetar.</p>';
    else
      h +=
        '<div class="tab"><table class="resumo"><thead><tr><th>Indicador</th><th>Com dado até</th><th class="n">Projeção para o ano</th><th class="n">Faixa</th><th class="n">' +
        (ano - 1) +
        '</th><th>Referência</th></tr></thead><tbody>' +
        linhas
          .map(({ ind, p, ant }) => {
            const ref = S.referencia(ind, String(ano), ctx),
              sit = S.situacao(ind, { valor: p.valor }, ref, []);
            return (
              '<tr><td><b>' +
              esc(ind.nome) +
              '</b><small>' +
              blocoFontes(ind).replace(/^<p class="fontes-ind">|<\/p>$/g, '') +
              '</small></td><td>' +
              esc(S.MESES[p.ate]) +
              (p.fechado ? '<small>ano completo</small>' : '<small>estimado: ' + esc(mesesTxt(p.faltam)) + '</small>') +
              '</td><td class="n"><b>' +
              esc(valorP(ind, p.valor)) +
              '</b>' +
              (p.num
                ? '<small>' +
                  nfx(p.num.central, 1) +
                  (ind.id === 'mortalidade' ? ' óbitos ÷ ' : ' ÷ ') +
                  nfx(p.den.central, 0) +
                  (ind.id === 'mortalidade' ? ' nascidos vivos' : '') +
                  '</small>'
                : '') +
              '</td><td class="n">' +
              (p.max - p.min > 0.005 ? esc(valorP(ind, p.min)) + ' a ' + esc(valorP(ind, p.max)) : '—') +
              '</td><td class="n">' +
              esc(S.texto(ind, ant)) +
              '</td><td>' +
              (ref ? selo(sit, ind) + '<small>' + esc(ref.rot) + '</small>' : '<span class="sit s-nd">Sem meta</span>') +
              '</td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div>';
    const om = S.valor(
      S.INDICADORES.find((i) => i.id === 'obito_materno'),
      String(ano),
      ctx,
    );
    if (om && typeof om.valor === 'number')
      h +=
        '<p class="nota">Óbitos maternos em ' +
        ano +
        ': <b>' +
        nf(om.valor, 0) +
        '</b> registrado(s) nos meses lançados (' +
        om.n +
        ' de 12). Não se projeta: basta um óbito no ano avaliado para não haver o ponto extra.</p>';
    const js = S.janelasMortalidade(ano, ctx, anoAtual);
    h += '<h3>Mortalidade infantil: janelas de três anos</h3>';
    if (!js.length) h += '<p class="vazio">Faltam óbitos e nascidos vivos mensais de três anos seguidos para montar a janela.</p>';
    else {
      const u = js[js.length - 1];
      h +=
        grafJanelas(js) +
        '<div class="tab"><table class="resumo"><thead><tr><th>Janela</th><th class="n">Óbitos</th><th class="n">Nascidos vivos</th><th class="n">Taxa por mil</th><th class="n">Janela anterior</th><th>Situação dos dados</th></tr></thead><tbody>' +
        js
          .map(
            (j) =>
              '<tr><td><b>' +
              j.de +
              ' a ' +
              j.ate +
              '</b></td><td class="n">' +
              nfx(j.obitos, j.estado === 'projecao' ? 1 : 0) +
              '</td><td class="n">' +
              nfx(j.nascidos, 0) +
              '</td><td class="n"><b>' +
              nfx(j.taxa, 2) +
              '</b>' +
              (j.max - j.min > 0.005 ? '<small>faixa: ' + nfx(j.min, 2) + ' a ' + nfx(j.max, 2) + '</small>' : '') +
              '</td><td class="n">' +
              (j.anterior != null
                ? nfx(j.anterior, 2) +
                  '<small>' +
                  (j.taxa < j.anterior ? 'redução' : j.taxa > j.anterior ? 'aumento' : 'igual') +
                  '</small>'
                : '—') +
              '</td><td><span class="sit ' +
              ESTADO[j.estado].cls +
              '">' +
              ESTADO[j.estado].rot +
              '</span></td></tr>',
          )
          .join('') +
        '</tbody></table></div>';
      if (u.margem != null)
        h +=
          '<p class="nota"><b>Margem da janela de ' +
          u.de +
          ' a ' +
          u.ate +
          ':</b> até ' +
          u.margem +
          ' óbito(s) em ' +
          esc(mesesTxt(u.faltamObitos)) +
          ' mantêm a taxa abaixo da janela anterior (' +
          nfx(u.anterior, 2) +
          ' por mil), com os nascidos vivos projetados.</p>';
    }
    corpo.innerHTML = h;
  }
  window.desenharSerie = () => {
    desenhar();
    desenharProj();
  };
})();
