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
  h += secFalta(comp, un ? (l) => l.unidade === un : null);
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
// ---------- o que falta no quadrimestre ----------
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
function secFalta(comp, filtro, titulo) {
  if (!ehQuad(comp)) return '';
  const linhas = [];
  for (const cod of NOTAS) {
    const cat = (window.CATALOGO || {})[cod] || { nome: cod, tipo: '' };
    const ls = linhasDe(cod, mesesDe(comp), '').filter(filtro || (() => true));
    for (const [, g] of agregar(ls, (l) => l.unidade + ' · ' + l.equipe)) {
      if (g.codigo !== cod) continue;
      const r = faltaPara(cod, g, cat.tipo, comp);
      if (r) linhas.push({ eq: g.rot, cod, nome: nomeSem(cod, cat.nome), tipo: cat.tipo, ...r });
    }
  }
  if (!linhas.length) return '';
  linhas.sort((a, b) => a.eq.localeCompare(b.eq, 'pt') || NOTAS.indexOf(a.cod) - NOTAS.indexOf(b.cod));
  return (
    '<h3>' +
    esc(titulo || 'O que falta para subir de conceito neste quadrimestre') +
    '</h3><table class="csv"><thead><tr><th>Equipe</th><th>Indicador</th><th class="n">Média até agora</th><th>Conceito</th><th>Próximo</th><th>Média necessária nos meses restantes</th></tr></thead><tbody>' +
    linhas
      .map(
        (x) =>
          '<tr><td>' +
          esc(x.eq) +
          '</td><td><b>' +
          esc(x.cod) +
          '</b> · ' +
          esc(x.nome) +
          '</td><td class="n">' +
          (x.m == null ? '–' : fmt(x.m, x.tipo)) +
          '<small>' +
          (x.k ? x.k + (x.k === 1 ? ' mês' : ' meses') : SEM_DESFECHO[x.cod] ? 'nenhum mês com quem feche o ciclo' : 'sem mês') +
          '</small></td><td>' +
          (x.atual ? kpill(x.atual) : '–') +
          '</td><td>' +
          kpill(x.prox) +
          '</td><td>' +
          esc(x.precisa) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table><p><small>Conta: o resultado do quadrimestre é a média dos meses; a média necessária é o valor que, somado aos meses já apurados, leva a média acima da faixa seguinte. Ficam de fora a C1, a B3 e a B5, cujas faixas não são crescentes (veja a régua). Na C2 e na C3 a conta supõe que, nos meses restantes, haja quem feche o ciclo.</small></p>'
  );
}
