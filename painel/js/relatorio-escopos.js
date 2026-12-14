// Painel APS · relatório (dossiês por município, unidade e equipe). Script comum: usa as funções e dados declarados nos outros arquivos relatorio-*.js.
// ---------- dossiês: município, unidade e equipe ----------
// Cada dossiê é uma sequência de páginas; o nome da unidade/equipe se repete no topo de TODAS as páginas dele (cabeçalho de tabela repetido na impressão).
const soltaEq = (e) => !e || e === 'Município' || /^sem equipe$/i.test(e);
const ordPt = (a, b) => a.localeCompare(b, 'pt');
function unidadesDe(comp) {
  return [
    ...new Set(
      linhasComp(comp)
        .map((l) => l.unidade)
        .filter((u) => u && u !== 'Município'),
    ),
  ].sort(ordPt);
}
function equipesDe(comp, un) {
  const m = new Map();
  for (const l of linhasComp(comp)) {
    if (!l.unidade || l.unidade === 'Município' || soltaEq(l.equipe)) continue;
    if (un && l.unidade !== un) continue;
    const k = l.unidade + '|' + l.equipe;
    if (!m.has(k)) m.set(k, { u: l.unidade, e: l.equipe, tipo: l.tipoEquipe || '' });
  }
  return [...m.values()].sort((a, b) => ordPt(a.u, b.u) || ordPt(a.e, b.e));
}
const curto = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const escMunicipio = () => ({
  nivel: 'Município',
  nome: 'Município de Cajamar',
  sub: 'Todas as unidades e equipes',
  uns: null,
  eqs: null,
  ref: false,
});
const escUnidade = (comp, u) => ({
  nivel: 'Unidade',
  nome: u,
  sub: equipesDe(comp, u).length + ' equipe(s) com dados',
  uns: new Set([u]),
  eqs: null,
  ref: true,
});
const escEquipe = (t) => ({
  nivel: 'Equipe',
  nome: t.e,
  sub: t.u + (t.tipo ? ' · ' + t.tipo : ''),
  uns: new Set([t.u]),
  eqs: new Set([t.u + '|' + t.e]),
  ref: true,
});
const escUnidades = (us) => ({
  nivel: 'Unidades · consolidado',
  nome: us.length + (us.length === 1 ? ' unidade' : ' unidades'),
  sub: curto(us.join(' · '), 230),
  uns: new Set(us),
  eqs: null,
  ref: true,
  lista: us.join(' · '),
});
const escEquipes = (ts) => ({
  nivel: 'Equipes · consolidado',
  nome: ts.length + (ts.length === 1 ? ' equipe' : ' equipes'),
  sub: curto(ts.map((t) => t.u + ' · ' + t.e).join(' | '), 230),
  uns: null,
  eqs: new Set(ts.map((t) => t.u + '|' + t.e)),
  ref: true,
  lista: ts.map((t) => t.u + ' · ' + t.e).join(' | '),
});
const filtroDe = (E) => (l) => (!E.uns || E.uns.has(l.unidade)) && (!E.eqs || E.eqs.has(l.unidade + '|' + l.equipe));
const legEnt = (E) =>
  '<div class="leg"><span><i class="k-r"></i>Regular</span><span><i class="k-s"></i>Suficiente</span><span><i class="k-b"></i>Bom</span><span><i class="k-o"></i>Ótimo</span><span><i style="background:#1F3C72;width:4px;border-radius:2px"></i>Resultado</span>' +
  (E.ref ? '<span><i class="tri"></i>Município (referência)</span>' : '') +
  '</div>';
// Corpo de um dossiê: réguas por grupo e, para o que não tem faixa, uma tabela. csvl acumula as linhas do CSV.
function corpoEscopo(comp, E, csvl) {
  const f = filtroDe(E);
  let corpo = '';
  // Ficha: os indicadores com régua vão para três blocos pela situação (a melhorar, em Ótimo, sem resultado);
  // os componentes e os indicadores sem faixa ficam numa tabela só, no fim.
  const fichas = [];
  let tab = '';
  for (const [, gc] of GRUPOS) {
    for (const cod of gc) {
      const todas = linhasDe(cod, mesesPara(cod, comp), '');
      const ls = E.uns || E.eqs ? todas.filter(f) : todas;
      if (!ls.length) continue;
      const cat = (window.CATALOGO || {})[cod] || { nome: cod, tipo: '' };
      const g = agregar(ls, () => 'T').get(cod + '|T');
      if (!g) continue;
      const v = resultado(g, cat.tipo),
        dEq = distEquipes(cod, ls, cat.tipo),
        k = dEq.n > 1 ? null : conceito(cod, v);
      const gm = E.ref ? agregar(todas, () => 'M').get(cod + '|M') : null,
        vm = gm ? resultado(gm, cat.tipo) : null;
      const direto = g.direto !== undefined || g.semDesfecho || cat.tipo === 'contagem',
        nu = direto ? '—' : num(cat.tipo === 'pontos' ? g.pts : g.num, 0),
        de = direto ? '—' : num(g.den, 0);
      csvl.push(
        '<tr><td>' +
          esc(E.nivel) +
          '</td><td>' +
          esc(E.nome) +
          '</td><td>' +
          esc(E.sub) +
          '</td><td>' +
          esc(cod) +
          '</td><td>' +
          esc(nomeSem(cod, cat.nome)) +
          '</td><td>' +
          nu +
          '</td><td>' +
          de +
          '</td><td>' +
          fmt(v, cat.tipo) +
          '</td><td>' +
          (k
            ? NOMEC[k]
            : dEq.n > 1
              ? 'por equipe: ' +
                ['o', 'b', 's', 'r']
                  .filter((x) => dEq.c[x])
                  .map((x) => dEq.c[x] + ' ' + NOMEC[x])
                  .join(', ')
              : '') +
          '</td><td>' +
          (E.ref ? fmt(vm, cat.tipo) : '') +
          '</td></tr>',
      );
      const r = faixasDe(cod) ? reguaHtml(cod, v, E.ref ? { ref: vm } : {}) : '';
      // C2/C3 sem desfecho no mês: fica no bloco das réguas, sem régua, com a observação (não vai para a tabela).
      if (!r && v == null && SEM_DESFECHO[cod] && faixasDe(cod))
        fichas.push({
          cod,
          ka: null,
          nm: nomeSem(cod, cat.nome),
          tipo: cat.tipo,
          vm,
          html:
            '<div class="reg"><div class="nm"><b>' +
            esc(cod) +
            '</b> · ' +
            esc(nomeSem(cod, cat.nome)) +
            '<div class="vl"><b>–</b>' +
            (E.ref ? '<span>município: ' + fmt(vm, cat.tipo) + '</span>' : '') +
            obsResultado(g, cat.tipo) +
            '</div></div><div></div></div>',
        });
      else if (r)
        fichas.push({
          cod,
          ka: conceito(cod, v),
          v,
          g,
          ls,
          tipo: cat.tipo,
          nm: nomeSem(cod, cat.nome),
          vm,
          pill: (dEq.n > 1 ? kpillDist(dEq) : kpill(k)) + (A_CONFIRMAR.has(cod) ? '*' : ''),
          doMes: (m) => {
            const tm = linhasDe(cod, [m], '');
            const gs = agregar(E.uns || E.eqs ? tm.filter(f) : tm, () => 'T').get(cod + '|T');
            return gs ? resultado(gs, cat.tipo) : null;
          },
          html:
            '<div class="reg"><div class="nm"><b>' +
            esc(cod) +
            '</b> · ' +
            esc(nomeSem(cod, cat.nome)) +
            '<div class="vl"><b>' +
            fmt(v, cat.tipo) +
            '</b>' +
            (dEq.n > 1 ? kpillDist(dEq) : kpill(k)) +
            (A_CONFIRMAR.has(cod) ? '*' : '') +
            (E.ref ? '<span>município: ' + fmt(vm, cat.tipo) + '</span>' : '') +
            '</div></div><div>' +
            r +
            '</div>' +
            serieHtml(comp, cat.tipo, (m) => {
              const tm = linhasDe(cod, [m], '');
              const gs = agregar(E.uns || E.eqs ? tm.filter(f) : tm, () => 'T').get(cod + '|T');
              return gs ? resultado(gs, cat.tipo) : null;
            }) +
            '</div>',
        });
      else
        tab +=
          '<tr' +
          fil(cod) +
          '><td><b>' +
          esc(cod) +
          '</b> · ' +
          esc(nomeSem(cod, cat.nome)) +
          '</td><td class="n">' +
          nu +
          '</td><td class="n">' +
          de +
          '</td><td class="n"><b>' +
          fmt(v, cat.tipo) +
          '</b>' +
          obsResultado(g, cat.tipo) +
          '</td>' +
          (E.ref ? '<td class="n">' + fmt(vm, cat.tipo) + '</td>' : '') +
          '</tr>';
    }
  }
  const ORD = ['r', 's', 'b'];
  const comK = fichas.filter((x) => x.ka);
  const melhorar = comK.filter((x) => x.ka !== 'o').sort((a, b) => ORD.indexOf(a.ka) - ORD.indexOf(b.ka));
  const otimos = comK.filter((x) => x.ka === 'o');
  const semRes = fichas.filter((x) => !x.ka);
  const fEsc = E.uns || E.eqs ? f : null;
  if (comK.length)
    corpo +=
      '<div class="plc" role="img" aria-label="Indicadores por conceito">' +
      ['r', 's', 'b', 'o']
        .map((k) => {
          const q = comK.filter((x) => x.ka === k).length;
          return '<div class="pc' + (q ? '' : ' zero') + '"><b>' + q + '</b><span class="cc k-' + k + '">' + NOMEC[k] + '</span></div>';
        })
        .join('') +
      '<p>' +
      comK.length +
      (comK.length === 1 ? ' indicador com conceito' : ' indicadores com conceito') +
      (E.nivel === 'Equipe' ? '' : ', pelo resultado do conjunto') +
      '.</p></div>';
  // Resumo em uma folha: todos os indicadores numa tabela, do pior para o melhor, com a ação principal de cada um.
  if (OPC.resumo && fichas.length) {
    const ORD2 = ['r', 's', 'b', 'o'];
    const pos = (x) => (x.ka ? ORD2.indexOf(x.ka) : 9);
    corpo +=
      '<table class="res"><thead><tr><th>Indicador</th><th class="n">Resultado</th><th>Conceito</th>' +
      (E.ref ? '<th class="n">Município</th>' : '') +
      '<th>Ação principal</th></tr></thead><tbody>' +
      fichas
        .slice()
        .sort((a, b) => pos(a) - pos(b))
        .map((x) => {
          const ac = x.ka && x.ka !== 'o' ? acoesDe(x.cod, x.v, comp, fEsc)[0] : null;
          return (
            '<tr class="rk-' +
            (x.ka || 'n') +
            '"><td><b>' +
            esc(x.cod) +
            '</b> · ' +
            esc(x.nm) +
            '</td><td class="n"><b>' +
            (x.ka ? fmt(x.v, x.tipo) : '–') +
            '</b></td><td>' +
            (x.ka ? x.pill : '<span class="sem">sem resultado</span>') +
            '</td>' +
            (E.ref ? '<td class="n">' + fmt(x.vm, x.tipo) + '</td>' : '') +
            '<td>' +
            (!x.ka
              ? 'Sem resultado no período.'
              : x.ka === 'o'
                ? 'Manter as práticas atuais.'
                : ac
                  ? esc(ac.texto) + (ac.alvo ? ' <small>(' + esc(ac.alvo) + ')</small>' : '')
                  : '—') +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table>';
  }
  // Fichas detalhadas: opção do emissor. Com o resumo ligado, começam em folha nova.
  if (!OPC.det) {
    corpo += secMelhoria(comp, fEsc, true);
    return corpo;
  }
  if (OPC.resumo && fichas.length) corpo += '<div class="detq"></div>';
  if (melhorar.length)
    corpo +=
      '<h3>Pontos de melhoria (' +
      melhorar.length +
      ')</h3>' +
      melhorar
        .map((x) => {
          const acs = acoesDe(x.cod, x.v, comp, fEsc);
          const fp = ehQuad(comp) ? faltaPara(x.cod, x.g, x.tipo, comp) : null;
          const eqs = [...agregar(x.ls, (l) => l.unidade + ' · ' + l.equipe).values()]
            .filter((y) => y.codigo === x.cod)
            .map((y) => ({ rot: y.rot, k: conceito(x.cod, resultado(y, x.tipo)) }));
          const baixas = eqs.length > 1 ? eqs.filter((y) => y.k === 'r' || y.k === 's') : [];
          return (
            '<div class="fic f-' +
            x.ka +
            '">' +
            x.html +
            '<div class="fa">' +
            (x.ka === 'o' || x.ka === 'b' ? '' : persistenciaHtml(x.cod, comp, x.doMes)) +
            (acs.length
              ? '<b>O que fazer</b><ul>' +
                acs.map((a) => '<li>' + esc(a.texto) + (a.alvo ? ' <small>(' + esc(a.alvo) + ')</small>' : '') + '</li>').join('') +
                '</ul>'
              : '') +
            (fp && fp.r ? '<p><b>Para ' + NOMEC[fp.prox] + ' no quadrimestre:</b> ' + esc(fp.precisa) + '.</p>' : '') +
            (baixas.length
              ? '<p><b>Equipes em Regular ou Suficiente:</b> ' +
                (baixas.length <= 4 ? esc(baixas.map((e) => e.rot).join('; ')) : baixas.length + ' de ' + eqs.length) +
                '.</p>'
              : '') +
            '</div></div>'
          );
        })
        .join('');
  else if (comK.length)
    corpo += '<h3>Pontos de melhoria</h3><p>Todos os indicadores com conceito estão em Ótimo. Manter as práticas atuais.</p>';
  // Cada bloco sai inteiro na impressão: se "Em Ótimo" não couber no resto da folha, passa todo para a seguinte, em vez de
  // deixar duas linhas soltas. Opção do emissor: começar sempre em folha nova (só se houver também pontos de melhoria).
  if (otimos.length)
    corpo +=
      '<div class="blk' +
      (OPC.sep && melhorar.length ? ' qb' : '') +
      '"><h3>Em Ótimo (' +
      otimos.length +
      ')</h3>' +
      otimos.map((x) => x.html).join('') +
      '</div>';
  if (semRes.length) corpo += '<div class="blk"><h3>Sem resultado no período</h3>' + semRes.map((x) => x.html).join('') + '</div>';
  if (tab)
    corpo +=
      '<h3>Componentes e indicadores sem faixa</h3><table><thead><tr><th>Indicador</th><th class="n">Numerador (ou pontos)</th><th class="n">Denominador</th><th class="n">Resultado</th>' +
      (E.ref ? '<th class="n">Município</th>' : '') +
      '</tr></thead><tbody>' +
      tab +
      '</tbody></table>';
  // As ações também vão para o CSV (tabela que não aparece no documento).
  corpo += secMelhoria(comp, fEsc, true);
  return corpo;
}
// Uma lista de dossiês, cada um começando em página nova e com o nome no topo de todas as suas páginas.
function secEscopos(comp, lista, intro) {
  if (!lista.length) return '<h2>Relatório</h2><p class="vazio">Nada selecionado ou sem dados nesta competência.</p>';
  const csvl = [];
  let out = OPC.pad ? secPadroes(comp) : '';
  // Referência do município: opção do emissor.
  if (!OPC.ref) lista = lista.map((E) => (E.ref ? { ...E, ref: false } : E));
  lista.forEach((E, i) => {
    const corpo = corpoEscopo(comp, E, csvl);
    out +=
      '<section class="pag"><table class="rep"><thead><tr><th><div class="ebn n-' +
      ({ Município: 'm', Unidade: 'u', Equipe: 'e' }[E.nivel] || 'g') +
      '"><small>' +
      esc(E.nivel) +
      '</small><b>' +
      esc(E.nome) +
      '</b><span>' +
      esc(E.sub) +
      '</span></div></th></tr></thead><tbody><tr><td>' +
      (i === 0 && intro ? '<p>' + intro + '</p>' : '') +
      (OPC.leg ? legEnt(E) : '') +
      (corpo || '<p class="vazio">Sem indicadores nesta competência.</p>') +
      '</td></tr></tbody></table></section>';
  });
  out +=
    '<table class="csv so-csv"><thead><tr><th>Nível</th><th>Abrangência</th><th>Detalhe</th><th>Código</th><th>Indicador</th><th>Numerador (ou pontos)</th><th>Denominador</th><th>Resultado</th><th>Conceito</th><th>Município</th></tr></thead><tbody>' +
    csvl.join('') +
    '</tbody></table>' +
    NOTA_SERIE();
  out +=
    '<p><small>* B4: os limites da nota (0,25; 0,5; 1) foram lidos como proporção (25%, 50% e 100%); a nota não informa a escala. Indicadores sem faixa definida aparecem na tabela, sem régua.</small></p>';
  return out;
}
// Padrões entre equipes: em cada indicador, quantas equipes do município estão em Regular ou Suficiente. Muitas equipes
// com o mesmo problema pedem ação de rede (fluxo, insumo, capacitação); poucas pedem apoio a quem está abaixo.
function secPadroes(comp) {
  const linhas = [];
  for (const [, gc] of GRUPOS)
    for (const cod of gc) {
      if (!faixasDe(cod)) continue;
      const cat = (window.CATALOGO || {})[cod] || { nome: cod, tipo: '' };
      const todas = linhasDe(cod, mesesPara(cod, comp), '').filter((l) => l.unidade !== 'Município' && !soltaEq(l.equipe));
      const eqs = [...agregar(todas, (l) => l.unidade + ' · ' + l.equipe).values()]
        .filter((g) => g.codigo === cod)
        .map((g) => ({ rot: g.rot, k: conceito(cod, resultado(g, cat.tipo)) }))
        .filter((e) => e.k);
      if (eqs.length < 4) continue;
      const baixas = eqs.filter((e) => e.k === 'r' || e.k === 's');
      if (!baixas.length) continue;
      const p = (baixas.length / eqs.length) * 100;
      const gm = agregar(todas, () => 'M').get(cod + '|M');
      const ac = acoesDe(cod, gm ? resultado(gm, cat.tipo) : null, comp, null)[0];
      linhas.push({ cod, nome: nomeSem(cod, cat.nome), n: eqs.length, b: baixas, p, ac, cl: p >= 50 ? 'sis' : p <= 25 ? 'loc' : 'par' });
    }
  if (!linhas.length) return '';
  linhas.sort((a, b) => b.p - a.p);
  const ROT = { sis: 'Sistêmico', par: 'Parcial', loc: 'Localizado' };
  return (
    '<section class="pag pad"><h2>Padrões entre equipes</h2><p>Em cada indicador, quantas equipes do município estão em Regular ou Suficiente. <b>Sistêmico</b> (metade ou mais das equipes): o problema é da rede e pede ação central, como fluxo, insumo ou capacitação. <b>Localizado</b> (até um quarto): apoio direto às equipes citadas. Só entram indicadores com 4 equipes avaliadas ou mais.</p>' +
    '<table><thead><tr><th>Indicador</th><th class="n">Equipes em Regular ou Suficiente</th><th>Leitura</th><th>Onde agir</th></tr></thead><tbody>' +
    linhas
      .map(
        (l) =>
          '<tr><td><b>' +
          esc(l.cod) +
          '</b> · ' +
          esc(l.nome) +
          '</td><td class="n"><b>' +
          l.b.length +
          '</b> de ' +
          l.n +
          ' (' +
          num(l.p, 0) +
          '%)</td><td><span class="pd pd-' +
          l.cl +
          '">' +
          ROT[l.cl] +
          '</span></td><td>' +
          (l.cl === 'loc' || (l.cl === 'par' && l.b.length <= 5)
            ? esc(l.b.map((e) => e.rot).join('; '))
            : l.ac
              ? esc(l.ac.texto) + (l.ac.alvo ? ' <small>(' + esc(l.ac.alvo) + ')</small>' : '')
              : '—') +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table></section>'
  );
}
const introEsc = (comRef) =>
  'A faixa colorida da régua mostra os conceitos do indicador (regular, suficiente, bom e ótimo). Todas as faixas têm a mesma largura e os números abaixo da régua são os limites de cada conceito. O marcador escuro é o resultado desta página' +
  (OPC.ref && comRef ? ' e o triângulo acima da régua é o município, para comparar.' : '.');
// Unidade com uma só equipe: quando o dossiê da equipe sai igual ao da unidade, a página da equipe não se repete e o
// nome dela passa para o cabeçalho da unidade.
function semRepetidas(comp, lista) {
  const corpo = (E) => corpoEscopo(comp, E, []);
  const fora = new Set();
  const out = lista.map((E) => {
    if (E.nivel !== 'Unidade') return E;
    const u = [...E.uns][0],
      eqs = lista.filter((x) => x.nivel === 'Equipe' && x.uns.has(u));
    if (eqs.length !== 1 || corpo(eqs[0]) !== corpo(E)) return E;
    fora.add(eqs[0]);
    const tipo = eqs[0].sub.slice(u.length + 3);
    return { ...E, sub: 'Equipe única: ' + eqs[0].nome + (tipo ? ' · ' + tipo : '') };
  });
  return out.filter((E) => !fora.has(E));
}
// Lista de dossiês de um lote. modo: todos | unidades | equipes. sel: valores marcados.
function listaLote(comp, modo, sel, comMun) {
  const L = [];
  if (comMun) L.push(escMunicipio());
  const eqs = equipesDe(comp, '');
  if (modo === 'todos') {
    for (const u of unidadesDe(comp)) {
      L.push(escUnidade(comp, u));
      for (const t of eqs.filter((x) => x.u === u)) L.push(escEquipe(t));
    }
  }
  if (modo === 'unidades') for (const u of unidadesDe(comp)) if (sel.includes(u)) L.push(escUnidade(comp, u));
  if (modo === 'equipes') for (const t of eqs) if (sel.includes(t.u + '|' + t.e)) L.push(escEquipe(t));
  return semRepetidas(comp, L);
}
// Seletor de caixas de marcar (unidades ou equipes agrupadas por unidade).
function painelSel(el, itens, marcados, aoMudar) {
  let h = '<label class="todas"><input type="checkbox" data-todas> <b>Marcar todas</b></label><div class="lista">',
    ult = null;
  for (const it of itens) {
    if (it.g && it.g !== ult) {
      h += '<div class="gr">' + esc(it.g) + '</div>';
      ult = it.g;
    }
    h += '<label><input type="checkbox" value="' + esc(it.v) + '"' + (marcados.has(it.v) ? ' checked' : '') + '> ' + esc(it.r) + '</label>';
  }
  el.innerHTML = h + '</div>';
  const cx = [...el.querySelectorAll('.lista input')],
    todas = el.querySelector('[data-todas]');
  const sinc = () => {
    todas.checked = cx.length > 0 && cx.every((c) => c.checked);
  };
  sinc();
  todas.onchange = () => {
    cx.forEach((c) => (c.checked = todas.checked));
    aoMudar && aoMudar();
  };
  cx.forEach(
    (c) =>
      (c.onchange = () => {
        sinc();
        aoMudar && aoMudar();
      }),
  );
}
const marcadosDe = (el) => [...el.querySelectorAll('.lista input:checked')].map((c) => c.value);
const itensSel = (comp, nivel) =>
  nivel === 'unidades'
    ? unidadesDe(comp).map((u) => ({ v: u, r: u }))
    : equipesDe(comp, '').map((t) => ({ v: t.u + '|' + t.e, r: t.e, g: t.u }));
