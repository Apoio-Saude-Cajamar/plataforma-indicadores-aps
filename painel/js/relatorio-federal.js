// Painel APS · relatório (indicadores federais e acompanhamento municipal). Script comum: usa as funções e dados declarados nos outros arquivos relatorio-*.js.
// ---------- federal e municipal ----------
// Indicador "filho" (C7-A…D, CVAT-CAD/ACO): recuado sob o indicador principal.
const fil = (cod) => (/^(C7|CVAT)-/.test(cod) ? ' class="filho"' : '');
function tabelaCods(cods, comp, un, comEquipes) {
  let corpo = '';
  for (const cod of cods) {
    const ls = linhasDe(cod, mesesPara(cod, comp), un);
    if (!ls.length) continue;
    const cat = (window.CATALOGO || {})[cod] || { nome: cod, tipo: '' };
    const mun = agregar(ls, () => 'M').get(cod + '|M');
    if (!mun) continue;
    const vm = resultado(mun, cat.tipo);
    let km = conceito(cod, vm),
      porEquipe = false;
    let eq = '';
    const dEq = km ? distEquipes(cod, ls, cat.tipo) : { c: {}, n: 0 };
    if (dEq.n > 1) porEquipe = true;
    if (comEquipes && FAIXA[cod]) {
      const c = { o: 0, b: 0, s: 0, r: 0 };
      let n = 0;
      [...agregar(ls, (l) => l.unidade + ' · ' + l.equipe).values()]
        .filter((g) => g.codigo === cod)
        .forEach((g) => {
          const k = conceito(cod, resultado(g, cat.tipo));
          if (k) {
            c[k]++;
            n++;
          }
        });
      porEquipe = n > 1;
      const dF = distEquipes(cod, ls, cat.tipo),
        fora = dF.fora;
      eq =
        (n
          ? ['o', 'b', 's', 'r']
              .filter((k) => c[k])
              .map((k) => c[k] + ' ' + NOMEC[k].toLowerCase())
              .join(' · ')
          : '') +
        (fora ? (n ? ' · ' : '') + fora + (dF.aguardando === fora ? ' aguardando leitura' : ' sem ninguém fechando o ciclo') : '');
    }
    // Sem numerador e denominador próprios: compostos (C7, CVAT), C2/C3 fora da apuração e contagens (Q12.2).
    const direto = mun.direto !== undefined || mun.semDesfecho || cat.tipo === 'contagem';
    const nu = direto ? '—' : cat.tipo === 'pontos' ? num(mun.pts, 0) : num(mun.num, 0),
      de = direto ? '—' : num(mun.den, 0);
    const aprox = cat.precisao === 'aproximado' ? ' ≈' : cat.precisao === 'piso' ? ' (piso)' : '';
    corpo +=
      '<tr' +
      fil(cod) +
      '><td><b>' +
      esc(cod) +
      '</b> · ' +
      esc(nomeSem(cod, cat.nome)) +
      (cat.meta ? '<small>Meta: ' + esc(cat.meta) + '</small>' : '') +
      '</td><td class="n">' +
      nu +
      '</td><td class="n">' +
      de +
      '</td><td class="n"><b>' +
      fmt(vm, cat.tipo) +
      '</b>' +
      aprox +
      obsResultado(mun, cat.tipo) +
      '</td><td>' +
      (porEquipe ? (comEquipes ? '<small>por equipe →</small>' : kpillDist(dEq)) : kpill(km) + (km && A_CONFIRMAR.has(cod) ? ' *' : '')) +
      '</td>' +
      (comEquipes ? '<td>' + esc(eq) + '</td>' : '') +
      '</tr>';
  }
  return corpo
    ? '<table class="csv"><thead><tr><th>Indicador</th><th class="n">Numerador (ou pontos)</th><th class="n">Denominador</th><th class="n">Resultado</th><th>Conceito</th>' +
        (comEquipes ? '<th>Equipes por conceito</th>' : '') +
        '</tr></thead><tbody>' +
        corpo +
        '</tbody></table>'
    : '';
}
function secFederal(comp, un) {
  let h =
    '<h2>Cofinanciamento federal</h2><p>Indicadores das notas metodológicas do Ministério da Saúde, a partir dos totais coletados do PEC e-SUS ' +
    (ehQuad(comp) ? 'no quadrimestre: cada resultado é a média dos meses coletados (NT nº 8/2026-DEAPS/SAPS/MS).' : 'no mês.') +
    ' O conceito é uma prévia para acompanhar as equipes; o resultado oficial é o do Ministério.</p>';
  let algum = false;
  for (const [gn, gc] of GRUPOS.slice(0, -1)) {
    const t = tabelaCods(gc, comp, un, true);
    if (t) {
      algum = true;
      h += '<h3>' + esc(gn) + '</h3>' + t;
    }
  }
  if (!algum) h += '<p class="vazio">Sem indicadores coletados nesta competência.</p>';
  h += secMelhoria(comp, un ? (l) => l.unidade === un : null);
  if ([...A_CONFIRMAR].some((c) => linhasComp(comp).some((l) => l.codigo === c)))
    h +=
      '<p><small>* B4: os limites da nota (0,25; 0,5; 1) foram lidos como proporção (25%, 50% e 100%); a nota não informa a escala.</small></p>';
  // por unidade
  if (!un) {
    const uns = [
      ...new Set(
        linhasComp(comp)
          .map((l) => l.unidade)
          .filter((u) => u && u !== 'Município'),
      ),
    ].sort();
    if (uns.length > 1) {
      const cods = NOTAS.filter((c) => linhasDe(c, mesesPara(c, comp), '').length);
      // Unidades nas linhas e indicadores nas colunas, em blocos de até 10 colunas (todas de uma vez na folha em paisagem).
      const nomeCurto = (u) => u.replace(/^(UBS|ESF|Psf|Usf|Posto de Saude)\s+(Enf(?:ermeiro)?\.?\s+|Dra?\s+|Vereador\s+)?/i, '');
      let t = '';
      const passo = $('orient').value === 'paisagem' ? cods.length : 10;
      for (let i = 0; i < cods.length; i += passo) {
        const bloco = cods.slice(i, i + passo);
        t +=
          '<table class="csv un"><thead><tr><th>Unidade</th>' +
          bloco.map((c) => '<th class="n">' + esc(c) + '</th>').join('') +
          '</tr></thead><tbody>' +
          uns
            .map(
              (u) =>
                '<tr><td>' +
                esc(nomeCurto(u)) +
                '</td>' +
                bloco
                  .map((cod) => {
                    const cat = (window.CATALOGO || {})[cod] || { tipo: '' };
                    const g = agregar(linhasDe(cod, mesesPara(cod, comp), ''), (l) => l.unidade).get(cod + '|' + u);
                    const v = g ? resultado(g, cat.tipo) : null;
                    const dU = distEquipes(cod, linhasDe(cod, mesesPara(cod, comp), u), cat.tipo),
                      k = dU.n > 1 ? null : conceito(cod, v);
                    // Unidade com várias equipes: o valor é o agregado e as letras contam as equipes (ex.: 1B 2R).
                    const letras =
                      ['o', 'b', 's', 'r']
                        .filter((x) => dU.c[x])
                        .map((x) => '<span class="cc k-' + x + '">' + dU.c[x] + NOMEC[x].charAt(0) + '</span>')
                        .join(' ') + (dU.fora ? ' <span class="cc">' + dU.fora + '–</span>' : '');
                    return (
                      '<td class="n">' +
                      fmt(v, cat.tipo) +
                      (dU.n > 1 || dU.fora ? ' ' + letras : k ? ' <span class="cc k-' + k + '">' + NOMEC[k].charAt(0) + '</span>' : '') +
                      '</td>'
                    );
                  })
                  .join('') +
                '</tr>',
            )
            .join('') +
          '</tbody></table>';
      }
      h +=
        '<h3>Resultado por unidade</h3>' +
        t +
        '<p><small>Conceito: O = ótimo, B = bom, S = suficiente, R = regular. Em unidades com mais de uma equipe, o valor é o agregado e as letras contam as equipes (1B 2R = uma equipe em Bom e duas em Regular). Na C2 e na C3, “1–” conta equipe sem desfecho no mês (fora da apuração). Colunas vazias de conceito: indicador sem faixa definida.</small></p>';
    }
  }
  return h;
}
// semQ14: no relatório completo, o absenteísmo (Q14.2.1) fica só na seção própria.
function secMunicipal(comp, un, semQ14) {
  const g = GRUPOS[GRUPOS.length - 1];
  const t = tabelaCods(semQ14 ? g[1].filter((c) => c !== 'Q14.2.1') : g[1], comp, un, false);
  return (
    '<h2>Acompanhamento municipal</h2><p>Indicadores acompanhados pelo município, fora do cofinanciamento federal.</p>' +
    (t || '<p class="vazio">Sem dados coletados nesta competência.</p>')
  );
}
// ---------- média necessária no quadrimestre (usada pelos pontos de melhoria) ----------
// Para cada equipe e indicador federal com faixas crescentes (Regular < Suficiente < Bom < Ótimo): a média mensal necessária
// nos meses que restam do quadrimestre para chegar ao conceito seguinte. O resultado do quadrimestre é a média dos meses
// (NT nº 8/2026-DEAPS/SAPS/MS); na C2 e na C3 só contam os meses com desfecho, e a conta supõe desfecho nos meses que faltam.
const ORDEM_K = ['r', 's', 'b', 'o'];
const TETO = { bp: 100, cvat: 10 };
function mesesQuad(comp) {
  const q = ehQuad(comp) ? comp : quadDoMes(comp);
  const [a, n] = q.split('-Q').map(Number);
  return [1, 2, 3, 4].map((i) => a + '-' + String((n - 1) * 4 + i).padStart(2, '0'));
}
function faltaPara(cod, g, tipo, comp) {
  const f = faixasDe(cod);
  if (!f || f.map((x) => x[2]).join('') !== 'rsbo') return null; // faixa não crescente (C1, B3, B5): fica de fora
  const vals = (g.porMes ? g.porMes.map((x) => resultado(x, tipo)) : [resultado(g, tipo)]).filter((v) => v != null && !isNaN(v));
  const k = vals.length,
    m = k ? vals.reduce((t, v) => t + v, 0) / k : null;
  const atual = m == null ? null : conceito(cod, m);
  if (atual === 'o') return null;
  const prox = atual ? ORDEM_K[ORDEM_K.indexOf(atual) + 1] : 's';
  const T = f.find((x) => x[2] === prox)[0];
  const estrito = conceito(cod, T) !== prox; // "acima de" (> T) ou "a partir de" (≥ T)
  const ultimo = mesesDe(ehQuad(comp) ? comp : quadDoMes(comp)).slice(-1)[0];
  const r = mesesQuad(comp).filter((x) => x > ultimo).length;
  const teto = TETO[FAIXA[cod]] != null ? TETO[FAIXA[cod]] : Infinity;
  let precisa;
  if (!r) precisa = 'quadrimestre sem meses restantes';
  else {
    const x = (T * (k + r) - (m || 0) * k) / r;
    precisa =
      x > teto || (x === teto && estrito)
        ? 'não alcança neste quadrimestre'
        : (estrito ? 'acima de ' : 'a partir de ') +
          fmt(Math.max(x, 0), tipo) +
          (r > 1 ? ' em média nos ' + r + ' meses' : ' no mês que falta');
  }
  return { m, k, atual, prox, precisa, r };
}
// ---------- pontos de melhoria ----------
// Para a abrangência do dossiê: os indicadores federais abaixo de Ótimo, do conceito mais baixo ao mais alto, com as
// ações propostas (as mesmas da apresentação para reuniões, em acoes-indicadores.js). Onde a extensão conta as boas
// práticas por pessoa, entram as três com mais gente sem cumprir; nos demais, a ação do próprio indicador.
// No quadrimestre, acrescenta a média necessária nos meses que restam para chegar ao conceito seguinte.
const nInt = (n) => Math.round(n).toLocaleString('pt-BR');
function acoesDe(cod, v, comp, filtro) {
  const f = filtro || (() => true);
  if (SUBITENS[cod])
    return SUBITENS[cod]
      .map((sub) => {
        const cat = (window.CATALOGO || {})[sub] || { nome: sub, tipo: '' };
        const g = agregar(linhasDe(sub, mesesPara(sub, comp), '').filter(f), () => 'T').get(sub + '|T');
        const val = g ? resultado(g, cat.tipo) : null;
        return val == null ? null : { val, texto: ACAO_SUB[sub], alvo: nomeSem(sub, cat.nome) + ': ' + fmt(val, cat.tipo) };
      })
      .filter((x) => x && x.texto)
      .sort((a, b) => a.val - b.val)
      .slice(0, 3);
  const P = PRATICAS[cod];
  if (P) {
    const coorte = COORTE.has(cod);
    let ls = linhasDe(cod, coorte ? mesesDe(comp) : [ultimoMes(comp)], '').filter(f);
    let fechou = false;
    if (coorte) {
      const d = ls.filter((l) => l.recorte === 'desfecho');
      fechou = d.length > 0;
      ls = fechou ? d : ls.filter((l) => l.recorte !== 'desfecho');
    }
    let n = 0;
    const feitos = {};
    for (const l of ls) {
      n += l.denominador || 0;
      for (const [k, q] of Object.entries(l.itens || {})) feitos[k] = (feitos[k] || 0) + (q || 0);
    }
    if (n) {
      const lista = Object.keys(P)
        .filter((k) => feitos[k] != null)
        .map((k) => ({ sem: Math.max(0, n - feitos[k]), pct: (feitos[k] / n) * 100, desc: P[k][0], texto: P[k][1] }))
        .filter((x) => x.pct < 95)
        .sort((a, b) => b.sem - a.sem || a.pct - b.pct)
        .slice(0, 3)
        .map((x) => ({
          texto: x.texto,
          alvo: x.desc + ': ' + (fechou ? nInt(x.sem) + ' de ' + nInt(n) + ' sem' : 'faltam ' + nInt(x.sem)),
        }));
      if (lista.length) return lista;
    }
  }
  return (ACAO[cod] ? ACAO[cod](v) : []).map((t) => ({ texto: t, alvo: '' }));
}
// soCsv: só a tabela, escondida do documento (vai para o CSV); usado quando as ações já aparecem junto de cada régua.
function secMelhoria(comp, filtro, soCsv) {
  const titulo = '';
  const f = filtro || (() => true);
  const itens = [];
  let comConceito = 0;
  for (const cod of NOTAS) {
    const cat = (window.CATALOGO || {})[cod] || { nome: cod, tipo: '' };
    const ls = linhasDe(cod, mesesPara(cod, comp), '').filter(f);
    if (!ls.length) continue;
    const g = agregar(ls, () => 'T').get(cod + '|T');
    if (!g) continue;
    const v = resultado(g, cat.tipo),
      k = conceito(cod, v);
    if (!k) continue;
    comConceito++;
    if (k === 'o') continue;
    const acs = acoesDe(cod, v, comp, f);
    if (!acs.length) continue;
    // Equipes da abrangência abaixo de Bom neste indicador (só quando há mais de uma).
    const eqs = [...agregar(ls, (l) => l.unidade + ' · ' + l.equipe).values()]
      .filter((x) => x.codigo === cod)
      .map((x) => ({ rot: x.rot, k: conceito(cod, resultado(x, cat.tipo)) }));
    const baixas = eqs.length > 1 ? eqs.filter((x) => x.k === 'r' || x.k === 's') : [];
    const fp = ehQuad(comp) ? faltaPara(cod, g, cat.tipo, comp) : null;
    itens.push({ cod, nome: nomeSem(cod, cat.nome), tipo: cat.tipo, v, k, acs, baixas, nEq: eqs.length, fp });
  }
  if (!comConceito) return '';
  const h3 = '<h3>' + esc(titulo || 'Pontos de melhoria') + '</h3>';
  if (soCsv && !itens.length) return '';
  if (!itens.length) return h3 + '<p>Todos os indicadores com conceito estão em Ótimo. Manter as práticas atuais.</p>';
  itens.sort((a, b) => ORDEM_K.indexOf(a.k) - ORDEM_K.indexOf(b.k) || NOTAS.indexOf(a.cod) - NOTAS.indexOf(b.cod));
  return (
    (soCsv ? '' : h3) +
    '<table class="csv melh' +
    (soCsv ? ' so-csv' : '') +
    '"><thead><tr><th>Indicador</th><th>Situação</th><th>Ações a tomar</th></tr></thead><tbody>' +
    itens
      .map(
        (x) =>
          '<tr><td><b>' +
          esc(x.cod) +
          '</b> · ' +
          esc(x.nome) +
          (x.baixas.length
            ? '<small>Equipes em Regular ou Suficiente: ' +
              (x.baixas.length <= 4 ? esc(x.baixas.map((e) => e.rot).join('; ')) : x.baixas.length + ' de ' + x.nEq) +
              '</small>'
            : '') +
          '</td><td><b>' +
          fmt(x.v, x.tipo) +
          '</b> ' +
          kpill(x.k) +
          (A_CONFIRMAR.has(x.cod) ? '*' : '') +
          (x.fp && x.fp.r ? '<small>Para ' + NOMEC[x.fp.prox] + ': ' + esc(x.fp.precisa) + '</small>' : '') +
          '</td><td><ul>' +
          x.acs.map((a) => '<li>' + esc(a.texto) + (a.alvo ? ' <small>(' + esc(a.alvo) + ')</small>' : '') + '</li>').join('') +
          '</ul></td></tr>',
      )
      .join('') +
    '</tbody></table>' +
    (soCsv
      ? ''
      : '<p><small>Entram os indicadores abaixo de Ótimo, do conceito mais baixo ao mais alto. Onde o PEC permite contar as boas práticas por pessoa, as ações são as das três práticas com mais pessoas sem cumprir, com a quantidade entre parênteses.' +
        (ehQuad(comp)
          ? ' No quadrimestre, o resultado é a média dos meses; "Para" indica a média necessária nos meses que restam para chegar ao conceito seguinte (não se aplica à C1, à B3 e à B5, cuja faixa não é crescente).'
          : '') +
        '</small></p>')
  );
}
