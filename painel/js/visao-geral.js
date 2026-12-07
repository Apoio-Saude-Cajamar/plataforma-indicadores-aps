// Painel APS · Visão geral das notas: federal, estadual e municipal, cada esfera na sua seção.
// Só reúne o que as páginas de cada esfera já calculam (federal-calculo.js, estadual-calculo.js, dados-municipal.js).
var dados = {}; // competência -> linhas de indicador (lida por federal-calculo.js)
// Globais lidas por estadual-calculo.js
let LANC = [],
  VAC = [],
  NESF = null,
  parcela = PARCELAS[PARCELAS.length - 1];
(function () {
  const $ = (id) => document.getElementById(id);
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = (c) => MES[Number(c.slice(5)) - 1] + ' de ' + c.slice(0, 4);
  const busca = (u) => fetch(u, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null));
  const tipoDe = (cod) => (window.CATALOGO[cod] || {}).tipo;
  const nomeDe = (cod) => nomeSem(cod, (window.CATALOGO[cod] || {}).nome || cod);
  const NOMEK = { o: 'Ótimo', b: 'Bom', s: 'Suficiente', r: 'Regular' };
  const pk = (k, cod) => (k ? '<span class="k k-' + k + '">' + NOMEK[k] + (A_CONFIRMAR.has(cod) ? '*' : '') + '</span>' : '');
  const vazio = (t) => '<p class="vazio">' + esc(t) + '</p>';

  // ------------------------------------------------------------ federal
  async function federal() {
    const el = $('fed');
    try {
      const d = await busca('/api/v1/competencias');
      const comps = ((d && d.competencias) || [])
        .map((c) => c.competencia)
        .filter((c) => /^\d{4}-\d{2}$/.test(c))
        .sort();
      if (!comps.length) return (el.innerHTML = vazio('Ainda não há coletas do PEC e-SUS.'));
      const ult = comps[comps.length - 1],
        nq = Math.ceil(Number(ult.slice(5)) / 4),
        q = ult.slice(0, 4) + '-Q' + nq;
      const doQuad = comps.filter((c) => c.slice(0, 4) === ult.slice(0, 4) && Math.ceil(Number(c.slice(5)) / 4) === nq);
      await Promise.all(
        doQuad.map(async (c) => {
          const x = await busca('/api/v1/dados?partes=indicadores&competencia=' + c);
          dados[c] = (x && x.indicadores) || [];
        }),
      );
      const coleta = (dados[ult] || [])
        .map((l) => l.coletadoEm)
        .filter(Boolean)
        .sort()
        .pop();
      const cel = (cod, ms) => {
        const g = agregar(linhasDe(cod, ms, ''), () => 'T').get(cod + '|T');
        if (!g) return { h: '<td class="n">–</td><td></td>', v: null, tem: false };
        const v = resultado(g, tipoDe(cod)),
          k = conceito(cod, v);
        return {
          h:
            '<td class="n"><b>' +
            fmt(v, tipoDe(cod)) +
            '</b></td><td>' +
            (k ? pk(k, cod) : v == null && SEM_DESFECHO[cod] ? '<span class="k k-x">aguardando</span>' : '') +
            '</td>',
          tem: true,
        };
      };
      const eqs = (cod) => {
        const t = distEquipes(cod, linhasDe(cod, doQuad, ''), tipoDe(cod));
        return t.n
          ? ['o', 'b', 's', 'r']
              .filter((k) => t.c[k])
              .map((k) => '<span class="k k-' + k + '" title="' + NOMEK[k] + '">' + t.c[k] + '</span>')
              .join(' ')
          : '';
      };
      let h = '',
        ast = false;
      for (const [grupo, cods] of GRUPOS.slice(0, 5)) {
        const ls = cods
          .filter((c) => NOTAS.includes(c))
          .map((c) => ({ c, m: cel(c, [ult]), qd: cel(c, doQuad) }))
          .filter((x) => x.m.tem || x.qd.tem);
        if (!ls.length) continue;
        h += '<tr class="grupo"><td colspan="7">' + esc(grupo) + '</td></tr>';
        for (const x of ls) {
          if (A_CONFIRMAR.has(x.c)) ast = true;
          h +=
            '<tr><td class="cod">' +
            esc(x.c) +
            '</td><td>' +
            esc(nomeDe(x.c)) +
            '</td>' +
            x.m.h +
            x.qd.h +
            '<td>' +
            eqs(x.c) +
            '</td></tr>';
        }
      }
      el.innerHTML =
        '<p class="sub">Último mês coletado: ' +
        nomeMes(ult) +
        (coleta ? ' (coleta de ' + new Date(coleta).toLocaleDateString('pt-BR') + ')' : '') +
        '. O quadrimestre é a média dos ' +
        doQuad.length +
        (doQuad.length === 1 ? ' mês coletado' : ' meses coletados') +
        ', como o Ministério calcula. Prévia para acompanhamento; o resultado oficial é o do Ministério da Saúde.</p>' +
        '<div class="rol"><table><thead><tr><th colspan="2">Indicador</th><th colspan="2">' +
        nomeMes(ult) +
        '</th><th colspan="2">' +
        nq +
        'º quadrimestre até agora</th><th>Equipes por conceito</th></tr></thead><tbody>' +
        h +
        '</tbody></table></div>' +
        (ast
          ? '<p class="nota">* B4: os limites da nota (0,25; 0,5; 1) foram lidos como proporção (25%, 50% e 100%); a nota não informa a escala.</p>'
          : '') +
        '<p class="links"><a href="/notas">Dashboard federal</a><a href="/ciclo">Quem fecha o ciclo (C2 e C3)</a><a href="/relatorio?tipo=federal&competencia=' +
        q +
        '">O que falta para subir de conceito</a><a href="/apresentacao">Apresentação para reuniões</a></p>';
      municipalPec(ult);
    } catch (_) {
      el.innerHTML = vazio('Não foi possível carregar as notas federais agora.');
    }
  }

  // ------------------------------------------------------------ estadual
  async function estadual() {
    const el = $('est');
    try {
      const [a, b, v] = await Promise.all([
        busca('/api/v1/estadual/lancamentos'),
        busca('/api/v1/composicao'),
        busca('/api/v1/vacinas-pec'),
      ]);
      if (!a) return (el.innerHTML = vazio('Não foi possível carregar os lançamentos do cofinanciamento estadual.'));
      LANC = a.vigentes || [];
      VAC = (v && v.doses) || [];
      const c = b && b.composicao;
      NESF = c ? (c.unidades || []).reduce((t, u) => t + (u.equipes || []).filter((e) => e.tipo === 'ESF').length, 0) : null;
      const r = calcular(),
        pontos = r.res.reduce((t, x) => t + (x.pct === null ? 0 : x.peso * x.pct), 0),
        pend = r.linhas.filter((x) => x.r.pct === null);
      el.innerHTML =
        '<p class="sub">IGM SUS Paulista, parte variável. Parcela ' +
        esc(parcela.n) +
        ': avalia o ' +
        NOMEQ(parcela.p) +
        ', comparado com o ' +
        NOMEQ(parcela.ant) +
        '.</p>' +
        '<div class="cartoes"><div class="cartao"><small>Nota da parte variável</small><b>' +
        fmtE(r.nota.final * 100, 1) +
        '%</b><span>' +
        fmtE(pontos, 2) +
        ' de 10 pontos' +
        (r.nota.extra ? ' + ponto extra (sem óbito materno)' : '') +
        '</span></div><div class="cartao"><small>Indicadores com dado</small><b>' +
        (r.linhas.length - pend.length) +
        ' de ' +
        r.linhas.length +
        '</b><span>' +
        (pend.length
          ? 'Falta lançar: peso ' +
            fmtE(
              pend.reduce((t, x) => t + x.it.peso, 0),
              1,
            ) +
            ' de 10.'
          : 'Todos com dado.') +
        '</span></div></div>' +
        '<div class="rol"><table><thead><tr><th>Indicador</th><th class="n">Peso</th><th>Valor</th><th>Resultado</th><th class="n">Pontos</th></tr></thead><tbody>' +
        r.linhas
          .map(
            (x) =>
              '<tr><td>' +
              esc(x.it.nome) +
              '</td><td class="n">' +
              fmtE(x.it.peso, 1) +
              '</td><td class="val">' +
              mostra(x.it, x.d) +
              '</td><td>' +
              pill(x.r.pct) +
              '</td><td class="n">' +
              (x.r.pct === null ? '–' : fmtE(x.it.peso * x.r.pct, 2)) +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div><p class="links"><a href="/estadual">Abrir o estadual (parcelas, regras e lançamentos)</a></p>';
    } catch (_) {
      el.innerHTML = vazio('Não foi possível carregar o cofinanciamento estadual agora.');
    }
  }

  // ------------------------------------------------------------ municipal
  const SIT = ['Atingida', 'No ritmo', 'Crítica', 'Não atingida', 'Sem dado'];
  const cls = (s) => 'sit-' + s.split(' ')[0];
  function municipal() {
    const D = window.MUNICIPAL,
      el = $('mun');
    if (!D || !D.metas) return (el.innerHTML = vazio('Sem as metas da PAS.'));
    const dirs = [...new Set(D.metas.map((m) => m.dir))];
    const conta = (ms) => SIT.map((s) => ms.filter((m) => m.sit === s).length);
    const tot = conta(D.metas);
    const abaixo = (D.vacinas || []).filter((v) => v.abaixo === 'Sim').length;
    const atencao = D.metas.filter((m) => ['Crítica', 'Não atingida', 'Sem dado'].includes(m.sit));
    el.innerHTML =
      '<p class="sub">Programação Anual de Saúde (PAS) 2026: situação das ' +
      D.metas.length +
      ' metas, pelo acumulado de janeiro a setembro.</p>' +
      '<div class="cartoes">' +
      SIT.map((s, i) =>
        tot[i]
          ? '<div class="cartao"><small>' + s + '</small><b>' + tot[i] + '</b><span>' + (tot[i] === 1 ? 'meta' : 'metas') + '</span></div>'
          : '',
      ).join('') +
      '<div class="cartao"><small>Vacinas abaixo da meta</small><b>' +
      abaixo +
      '</b><span>de ' +
      (D.vacinas || []).length +
      ' acompanhadas</span></div></div>' +
      '<div class="rol"><table><thead><tr><th>Diretriz</th>' +
      SIT.map((s) => '<th class="n">' + s + '</th>').join('') +
      '<th class="n">Metas</th></tr></thead><tbody>' +
      dirs
        .map((d) => {
          const ms = D.metas.filter((m) => m.dir === d),
            c = conta(ms);
          return (
            '<tr><td>' +
            esc(d) +
            '</td>' +
            c.map((n) => '<td class="n">' + (n || '–') + '</td>').join('') +
            '<td class="n"><b>' +
            ms.length +
            '</b></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>' +
      (atencao.length
        ? '<h3>Metas que pedem atenção</h3><div class="rol"><table><thead><tr><th>Meta</th><th>Indicador</th><th>Situação</th><th>Responsável</th></tr></thead><tbody>' +
          atencao
            .map(
              (m) =>
                '<tr><td><b>' +
                esc(m.id) +
                '</b> · ' +
                esc(m.meta) +
                '</td><td>' +
                esc(m.ind) +
                '</td><td><span class="pill ' +
                cls(m.sit) +
                '">' +
                esc(m.sit) +
                '</span></td><td>' +
                esc(m.resp || '') +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table></div>'
        : '') +
      '<div id="mun-pec"></div><p class="links"><a href="/municipal">Abrir o municipal (todas as metas, vacinas e pendências)</a><a href="/producao">Produção e notas</a></p>';
  }
  // Indicadores municipais lidos do PEC (fora do cofinanciamento federal), no último mês coletado.
  function municipalPec(ult) {
    const el = $('mun-pec');
    if (!el) return;
    const ls = GRUPOS[5][1]
      .map((cod) => {
        const g = agregar(linhasDe(cod, [ult], ''), () => 'T').get(cod + '|T');
        const v = g ? resultado(g, tipoDe(cod)) : null;
        return v == null
          ? null
          : '<tr><td>' +
              esc(nomeDe(cod)) +
              '</td><td class="n"><b>' +
              fmt(v, tipoDe(cod)) +
              '</b></td><td>' +
              esc((window.CATALOGO[cod] || {}).meta || '') +
              '</td></tr>';
      })
      .filter(Boolean);
    if (ls.length)
      el.innerHTML =
        '<h3>Indicadores municipais lidos do PEC · ' +
        nomeMes(ult) +
        '</h3><div class="rol"><table><thead><tr><th>Indicador</th><th class="n">Valor</th><th>Meta de referência</th></tr></thead><tbody>' +
        ls.join('') +
        '</tbody></table></div>';
  }

  municipal();
  federal();
  estadual();
  $('imprimir').onclick = () => window.print();
})();
