// Painel APS · "Quem fecha o ciclo (C2 e C3)": o grupo do mês que dá a nota da C2 e da C3 (NT nº 8/2026-DEAPS/SAPS/MS),
// lido pela extensão no começo do mês (recorte "desfecho"), e as gestações que seguem abertas no PEC depois da 42ª semana.
// Só totais por equipe (GET /api/v1/dados). Nenhuma pessoa é identificada: para achá-las, a equipe usa a lista do PEC.
(function () {
  const $ = (id) => document.getElementById(id);
  const MESES = [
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
  const mesLong = (c) => MESES[Number(c.slice(5)) - 1] + ' de ' + c.slice(0, 4);
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ordPt = (a, b) => String(a).localeCompare(String(b), 'pt');
  const nota = (soma, n) => (n ? (soma / n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '—');
  const pct = (v) => (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%';

  const PRATICAS = {
    C3: {
      A: '1ª consulta até a 12ª semana',
      B: '7 ou mais consultas na gestação',
      C: '7 ou mais aferições de pressão arterial',
      D: '7 ou mais registros de peso e altura',
      E: '3 ou mais visitas do ACS na gestação',
      F: 'dTpa a partir da 20ª semana',
      G: 'sífilis, HIV e hepatites B e C no 1º trimestre',
      H: 'sífilis e HIV no 3º trimestre',
      I: 'consulta de médico ou enfermeiro no puerpério',
      J: 'visita do ACS no puerpério',
      K: 'atendimento odontológico na gestação',
    },
    C2: {
      A: '1ª consulta até 30 dias de vida',
      B: '9 ou mais consultas até os 2 anos',
      C: '9 ou mais registros de peso e altura até os 2 anos',
      D: '2 visitas do ACS (até 30 dias e até 6 meses de vida)',
      E: 'vacinas do esquema da nota em dia',
    },
  };

  // Meses: o atual e os 5 anteriores.
  const hoje = new Date();
  const meses = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    meses.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
  }
  const pedido = new URLSearchParams(location.search).get('mes');
  $('mes').innerHTML = meses.map((m) => '<option value="' + m + '">' + mesLong(m) + '</option>').join('');
  if (pedido && meses.includes(pedido)) $('mes').value = pedido;

  const cache = {};
  async function dados(comp) {
    if (!cache[comp]) {
      cache[comp] = fetch('/api/v1/dados?partes=indicadores&competencia=' + comp, { credentials: 'same-origin' }).then(async (r) =>
        r.ok ? (await r.json()).indicadores || [] : [],
      );
    }
    return cache[comp];
  }
  let COMPS = null;
  async function competencias() {
    if (!COMPS) {
      const r = await fetch('/api/v1/competencias', { credentials: 'same-origin' });
      COMPS = r.ok ? ((await r.json()).competencias || []).map((c) => c.competencia).sort() : [];
    }
    return COMPS;
  }

  // "O que falta": por prática, quantas pessoas do grupo ainda não cumprem. O item H da C3 vem estimado (ver extensão).
  function falta(cod, l) {
    const n = l.denominador || 0;
    if (!n) return '<span class="vz">—</span>';
    const itens = l.itens || {};
    const est = (l.extras || {}).hEstimado;
    const partes = [];
    for (const [k, desc] of Object.entries(PRATICAS[cod])) {
      if (cod === 'C3' && k === 'H' && est && est.semH) {
        const t =
          est.taxa == null
            ? 'Sífilis e HIV no 3º trimestre: a lista do PEC não mostra o exame depois da 42ª semana e não houve base para estimar.'
            : 'Sífilis e HIV no 3º trimestre: a lista do PEC não mostra o exame depois da 42ª semana. Estimado pela proporção das gestantes de 38 a 42 semanas da ' +
              est.nivel +
              ' que já têm o exame (' +
              pct(est.taxa) +
              ').';
        const resto = est.taxa == null ? '?' : '~' + Math.round(est.semH * (1 - est.taxa));
        partes.push('<span class="est" title="' + esc(t) + '"><b>H</b> ' + resto + '</span>');
        continue;
      }
      const m = n - (itens[k] || 0);
      if (m > 0) partes.push('<span title="' + esc(k + ': ' + desc) + '"><b>' + k + '</b> ' + m + '</span>');
    }
    return partes.length ? '<div class="falta">' + partes.join('') + '</div>' : '<span class="ok">nada</span>';
  }

  function legenda(cod) {
    return (
      '<ol class="legenda" type="A">' +
      Object.values(PRATICAS[cod])
        .map((d) => '<li>' + esc(d) + '</li>')
        .join('') +
      '</ol>'
    );
  }

  async function desenhar() {
    const mes = $('mes').value,
      un = $('un').value;
    const doc = $('doc');
    doc.innerHTML = '<p class="vazio"><span class="carr">Carregando…</span></p>';
    try {
      const ls = await dados(mes);
      const grupo = ls.filter((l) => l.recorte === 'desfecho' && (l.codigo === 'C2' || l.codigo === 'C3'));
      // Pendência de baixa: linhas de situação da C3 do mês, ou do último mês coletado antes dele.
      let compSit = mes,
        sit = ls.filter((l) => l.recorte !== 'desfecho' && l.codigo === 'C3');
      if (!sit.length) {
        const ant = (await competencias()).filter((c) => c <= mes).pop();
        if (ant) {
          compSit = ant;
          sit = (await dados(ant)).filter((l) => l.recorte !== 'desfecho' && l.codigo === 'C3');
        }
      }
      // Unidades para o filtro
      const todas = [...new Set([...grupo, ...sit].map((l) => l.unidade).filter((u) => u && u !== 'Município'))].sort(ordPt);
      const atual = $('un').value;
      $('un').innerHTML = '<option value="">Todas</option>' + todas.map((u) => '<option>' + esc(u) + '</option>').join('');
      if (todas.includes(atual)) $('un').value = atual;
      const filtro = (l) => !$('un').value || l.unidade === $('un').value;

      let h = '<h1>Quem fecha o ciclo · ' + esc(mesLong(mes)) + (un ? ' · ' + esc(un) : '') + '</h1>';
      const g = grupo.filter(filtro);
      if (!g.length) {
        h +=
          '<p>A leitura de quem fecha o ciclo em ' +
          esc(mesLong(mes)) +
          ' ainda não foi feita' +
          (un ? ' nesta unidade' : '') +
          '. Ela é feita pela extensão Coletor APS, junto com a "Coleta do mês", nos primeiros dias do mês. Sem ela, a C2 e a C3 do mês ficam sem nota.</p>';
      } else {
        const leitura = g
          .map((l) => (l.extras || {}).leituraEm || l.coletadoEm)
          .filter(Boolean)
          .sort()
          .pop();
        const fimMes = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0, 23, 59, 59);
        const depois = leitura && new Date(leitura) > fimMes;
        const soma = (cod, campo) => g.filter((l) => l.codigo === cod).reduce((t, l) => t + (l[campo] || 0), 0);
        const n3 = soma('C3', 'denominador'),
          n2 = soma('C2', 'denominador');
        const depoisDos2 = g.filter((l) => l.codigo === 'C2').reduce((t, l) => t + ((l.extras || {}).depoisDos2 || 0), 0);
        h +=
          '<p>Leitura de ' +
          (leitura ? new Date(leitura).toLocaleDateString('pt-BR') : 'data não informada') +
          (depois ? ' (feita depois do fim do mês: mostra o PEC do dia da leitura)' : '') +
          '. ' +
          '<b>C3:</b> ' +
          n3 +
          ' gestação(ões) fecham o ciclo, nota estimada ' +
          nota(soma('C3', 'somaPontos'), n3) +
          '. ' +
          '<b>C2:</b> ' +
          n2 +
          ' criança(s) fazem 2 anos, nota estimada ' +
          nota(soma('C2', 'somaPontos'), n2) +
          '.</p>';
        if (depoisDos2)
          h +=
            '<p class="dica">' +
            depoisDos2 +
            ' criança(s) já tinham 2 anos no dia da leitura: as contagens do PEC (consultas, peso e altura) podem incluir o que foi registrado depois do aniversário.</p>';
        h +=
          '<p class="dica">Os números de “O que falta” são pessoas do grupo que ainda não cumprem a prática; passe o mouse sobre a letra para ver qual é. Na C3, o ciclo fecha 336 dias depois da DUM quando o parto não tem baixa no PEC (Nota C3: 294 dias de gestação e 42 de puerpério).</p>';
        const porUn = new Map();
        for (const l of g) {
          if (!porUn.has(l.unidade)) porUn.set(l.unidade, new Map());
          const k = l.ine || l.equipe;
          const e = porUn.get(l.unidade).get(k) || { equipe: l.equipe };
          e[l.codigo] = l;
          porUn.get(l.unidade).set(k, e);
        }
        for (const [u, eqs] of [...porUn].sort((a, b) => ordPt(a[0], b[0]))) {
          h +=
            '<h2 class="unid">' +
            esc(u) +
            '</h2><table class="ciclo"><thead><tr><th>Equipe</th><th class="n">Gestações</th><th class="n">Nota C3</th><th>O que falta (C3)</th><th class="n">Crianças</th><th class="n">Nota C2</th><th>O que falta (C2)</th></tr></thead><tbody>';
          for (const e of [...eqs.values()].sort((a, b) => ordPt(a.equipe, b.equipe))) {
            const c3 = e.C3 || { denominador: 0 },
              c2 = e.C2 || { denominador: 0 };
            h +=
              '<tr><td>' +
              esc(e.equipe) +
              '</td><td class="n">' +
              (c3.denominador || 0) +
              '</td><td class="n">' +
              nota(c3.somaPontos, c3.denominador) +
              '</td><td>' +
              (e.C3 ? falta('C3', c3) : '<span class="vz">não lida</span>') +
              '</td><td class="n">' +
              (c2.denominador || 0) +
              '</td><td class="n">' +
              nota(c2.somaPontos, c2.denominador) +
              '</td><td>' +
              (e.C2 ? falta('C2', c2) : '<span class="vz">não lida</span>') +
              '</td></tr>';
          }
          h += '</tbody></table>';
        }
        h += '<h3>Práticas da C3</h3>' + legenda('C3') + '<h3>Práticas da C2</h3>' + legenda('C2');
      }

      // Gestações que seguem abertas no PEC depois da 42ª semana.
      const abertas = sit
        .filter(filtro)
        .map((l) => ({ l, de42: (l.extras || {}).puerperasPor294 || 0, mais48: l.excluidos || 0 }))
        .filter((x) => x.de42 || x.mais48);
      h += '<h2>Gestações abertas no PEC depois da 42ª semana</h2>';
      if (!sit.length) h += '<p class="vz">Ainda não há coleta da C3 para mostrar.</p>';
      else if (!abertas.length) h += '<p class="ok">Nenhuma na coleta de ' + esc(mesLong(compSit)) + '.</p>';
      else {
        const t42 = abertas.reduce((t, x) => t + x.de42, 0),
          t48 = abertas.reduce((t, x) => t + x.mais48, 0);
        h +=
          '<p>Na coleta de ' +
          esc(mesLong(compSit)) +
          ', ' +
          (t42 + t48) +
          ' gestação(ões) seguem abertas na lista do PEC depois da 42ª semana: ' +
          t42 +
          ' entre a 42ª e a 48ª semana (contam como puérperas pela Nota C3) e ' +
          t48 +
          ' depois da 48ª (já fora da conta). Confira cada uma no prontuário:</p>' +
          '<ul class="lista-acao"><li><b>Houve parto:</b> registre a baixa no PEC com a data real do parto.</li>' +
          '<li><b>Houve aborto:</b> registre com o CID-10 ou o CIAP-2; a Nota C3 tira a gestação da conta.</li>' +
          '<li><b>Mudou de território ou de equipe, ou óbito:</b> corrija o cadastro; a Nota C3 também tira da conta.</li></ul>' +
          '<table class="ciclo"><thead><tr><th>Unidade</th><th>Equipe</th><th class="n">42ª a 48ª semana</th><th class="n">Depois da 48ª</th></tr></thead><tbody>' +
          abertas
            .sort((a, b) => ordPt(a.l.unidade, b.l.unidade) || ordPt(a.l.equipe, b.l.equipe))
            .map(
              (x) =>
                '<tr><td>' +
                esc(x.l.unidade) +
                '</td><td>' +
                esc(x.l.equipe) +
                '</td><td class="n">' +
                x.de42 +
                '</td><td class="n">' +
                x.mais48 +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table>';
      }
      doc.innerHTML = h;
    } catch (e) {
      doc.innerHTML = '<p class="vazio">Não foi possível carregar agora (' + esc(e.message || e) + ').</p>';
    }
  }

  $('mes').onchange = () => {
    history.replaceState(null, '', '?mes=' + $('mes').value);
    desenhar();
  };
  $('un').onchange = desenhar;
  $('imprimir').onclick = () => window.print();
  desenhar();
})();
