// Painel APS · Apresentação para reuniões: os acompanhamentos em telas 16:9, para projetar ou salvar em PDF.
// Três visões:
//  - notas: resultado, conceito, régua, evolução no quadrimestre, boas práticas e equipes de cada indicador;
//  - solucoes: o que falta para subir de conceito, onde agir primeiro, ações propostas e equipes prioritárias, e um plano
//    de ação editável no fim;
//  - combinada: as duas na mesma tela.
// Comparativo opcional com outro período do mesmo tipo (variação no resumo, na lombada e numa tela própria).
// Abrangência: município, unidade ou equipe. Período: mês ou quadrimestre (média dos resultados mensais, NT nº 8/2026-DEAPS/SAPS/MS).
// Usa só o que já está no Painel (GET /api/v1/dados), com o mesmo cálculo das outras telas (federal-calculo.js). Só totais.
var dados = {}; // competência -> linhas de indicador (lida por federal-calculo.js)
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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
  const ehQuad = (c) => /-Q\d$/.test(String(c));
  const quadDoMes = (m) => m.slice(0, 4) + '-Q' + Math.ceil(Number(m.slice(5, 7)) / 4);
  const nomePeriodo = (c) =>
    ehQuad(c) ? c.slice(-1) + 'º quadrimestre de ' + c.slice(0, 4) : MESES[Number(c.slice(5)) - 1] + ' de ' + c.slice(0, 4);
  const mesCurto = (m) => MESES[Number(m.slice(5)) - 1].slice(0, 3) + '/' + m.slice(2, 4);
  const NOMEK = { o: 'Ótimo', b: 'Bom', s: 'Suficiente', r: 'Regular' };
  const RANK = { r: 0, s: 1, b: 2, o: 3 };
  const num = (n) => Math.round(n).toLocaleString('pt-BR');
  let COMPS = [];

  // ---------------------------------------------------------------- boas práticas e ações propostas
  // Práticas de cada nota (o que a extensão conta por pessoa) e a ação proposta para quem ainda não cumpre.
  const PRATICAS = {
    C2: {
      A: [
        '1ª consulta até 30 dias de vida',
        'Agendar a consulta do recém-nascido para a 1ª semana, a partir da alta da maternidade; o ACS confirma na visita.',
      ],
      B: [
        '9 ou mais consultas até os 2 anos',
        'Calendário de puericultura com a próxima consulta marcada na saída; busca ativa de faltosos pelo ACS.',
      ],
      C: ['9 ou mais registros de peso e altura', 'Registrar peso e comprimento ou altura em todo atendimento da criança.'],
      D: [
        '2 visitas do ACS (até 30 dias e até 6 meses)',
        'Programar a visita do ACS até 30 dias de vida e outra até 6 meses, registradas com a criança identificada.',
      ],
      E: [
        'vacinas do esquema da nota em dia',
        'Conferir a caderneta em todo contato, buscar os atrasos e registrar no PEC as doses aplicadas fora da unidade.',
      ],
    },
    C3: {
      A: [
        '1ª consulta até a 12ª semana',
        'Captação precoce: teste rápido de gravidez no acolhimento e 1ª consulta na mesma semana; o ACS identifica atraso menstrual na visita.',
      ],
      B: ['7 ou mais consultas na gestação', 'Calendário de pré-natal com a próxima consulta marcada na saída; busca ativa de faltosas.'],
      C: ['7 ou mais aferições de pressão arterial', 'Aferir e registrar a pressão arterial em toda consulta de pré-natal.'],
      D: ['7 ou mais registros de peso e altura', 'Registrar peso e altura em toda consulta de pré-natal.'],
      E: ['3 ou mais visitas do ACS na gestação', 'Programar 3 visitas do ACS na gestação, registradas com a gestante identificada.'],
      F: ['dTpa a partir da 20ª semana', 'Conferir a dTpa a partir da 20ª semana em toda consulta e vacinar na própria unidade.'],
      G: [
        'sífilis, HIV e hepatites B e C no 1º trimestre',
        'Testes rápidos de sífilis, HIV e hepatites B e C na 1ª consulta, com registro no PEC.',
      ],
      H: ['sífilis e HIV no 3º trimestre', 'Repetir sífilis e HIV no 3º trimestre, com registro no PEC.'],
      I: [
        'consulta de médico ou enfermeiro no puerpério',
        'Registrar a baixa do parto no PEC no primeiro atendimento depois do parto e fazer a consulta puerperal dentro dos 42 dias.',
      ],
      J: ['visita do ACS no puerpério', 'Visita do ACS na primeira semana depois da alta da maternidade.'],
      K: ['atendimento odontológico na gestação', 'Agendar a consulta odontológica já na 1ª consulta de pré-natal.'],
    },
    C4: {
      A: [
        'consulta de médico ou enfermeiro em 6 meses',
        'Busca ativa de quem está há mais de 6 meses sem consulta; retorno marcado na saída.',
      ],
      B: ['pressão arterial aferida em 6 meses', 'Aferir e registrar a pressão em todo contato, inclusive no acolhimento.'],
      C: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento.'],
      D: [
        '2 visitas do ACS em 12 meses',
        'Incluir as pessoas com diabetes na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.',
      ],
      E: ['hemoglobina glicada em 12 meses', 'Solicitar a hemoglobina glicada anual e registrar a avaliação do resultado.'],
      F: ['avaliação dos pés em 12 meses', 'Avaliação dos pés anual, registrada no PEC.'],
    },
    C5: {
      A: [
        'consulta de médico ou enfermeiro em 6 meses',
        'Busca ativa de quem está há mais de 6 meses sem consulta; retorno marcado na saída.',
      ],
      B: ['pressão arterial aferida em 6 meses', 'Aferir e registrar a pressão em todo contato, inclusive no acolhimento.'],
      C: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento.'],
      D: [
        '2 visitas do ACS em 12 meses',
        'Incluir as pessoas com hipertensão na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.',
      ],
    },
    C6: {
      A: [
        'consulta de médico ou enfermeiro em 12 meses',
        'Busca ativa das pessoas idosas sem consulta no ano; agenda reservada para elas.',
      ],
      B: ['peso e altura em 12 meses', 'Registrar peso e altura no atendimento da pessoa idosa.'],
      C: ['2 visitas do ACS em 12 meses', 'Incluir as pessoas idosas na rota do ACS: 2 visitas no ano, com 30 dias ou mais entre elas.'],
      D: [
        'vacina contra influenza em 12 meses',
        'Conferir a vacina contra influenza em todo contato e registrar as doses aplicadas fora da unidade.',
      ],
    },
  };
  // C2 e C3: o resultado vem de quem fechou o ciclo (o que faltou não se recupera); C4 a C6: pessoas acompanhadas agora.
  const COORTE = new Set(['C2', 'C3']);
  // Subitens que viram "práticas" na tela: a C7 (itens A a D) e a CVAT (cadastro e acompanhamento).
  const SUBITENS = { C7: ['C7-A', 'C7-B', 'C7-C', 'C7-D'], CVAT: ['CVAT-CAD', 'CVAT-ACO'] };
  const ACAO_SUB = {
    'C7-A':
      'Busca ativa de quem tem 25 a 64 anos sem exame de colo do útero no período da nota; registrar a solicitação e a avaliação do resultado.',
    'C7-B': 'Vacinação contra HPV nas escolas e conferência da caderneta das meninas de 9 a 14 anos em todo contato.',
    'C7-C':
      'Registrar o código CIAP ou CID de saúde sexual e reprodutiva da nota nos atendimentos de médico ou enfermeiro de quem tem 14 a 69 anos.',
    'C7-D': 'Solicitar a mamografia de quem tem 50 a 69 anos sem exame em 24 meses; registrar a avaliação do resultado.',
    'CVAT-CAD': 'Atualizar o cadastro individual e o do domicílio (24 meses): a pessoa com os dois atualizados conta em dobro no índice.',
    'CVAT-ACO':
      'Garantir mais de um contato em 12 meses para cada pessoa: dois tipos de atendimento ou duas visitas domiciliares realizadas.',
  };
  // Ações para indicadores sem práticas por pessoa (função do valor, para os que pioram dos dois lados da faixa).
  const ACAO = {
    C1: (v) =>
      v != null && v > 70
        ? ['Reservar horários para a demanda do dia: acima de 70% de demanda programada a faixa volta a Regular.']
        : [
            'Organizar a agenda por ciclo de vida e condição (pré-natal, puericultura, condições crônicas) e marcar o retorno na saída.',
            'Registrar no PEC o tipo de atendimento certo (consulta agendada ou cuidado continuado).',
          ],
    B1: () => [
      'Agendar a primeira consulta odontológica programática da população vinculada, a começar por gestantes, crianças e pessoas com condições crônicas.',
    ],
    B2: () => ['Plano de tratamento com retornos marcados até a conclusão e registro do tratamento concluído.'],
    B3: (v) =>
      v != null && v < 3
        ? ['Conferir o registro das exodontias: abaixo de 3% a faixa é Regular.']
        : ['Priorizar procedimentos preventivos e restauradores e rever as indicações de extração.'],
    B4: () => [
      'Escovação supervisionada nas escolas para crianças de 6 a 12 anos, com cada participante identificado por CPF ou CNS válido.',
    ],
    B5: (v) =>
      v != null && v > 85
        ? ['Rever o registro dos procedimentos: acima de 85% a faixa é Regular.']
        : ['Ampliar os procedimentos preventivos nas consultas odontológicas.'],
    B6: () => ['Ampliar o tratamento restaurador atraumático, sobretudo em crianças e em atendimentos fora da unidade.'],
    M1: () => [
      'Seguimento das pessoas atendidas pela eMulti: retornos e atividades coletivas registrados no PEC (mais atendimentos por pessoa).',
    ],
    M2: () => [
      'Mais atendimentos e atividades coletivas compartilhados e resposta a todos os compartilhamentos do cuidado, registrados no PEC.',
    ],
    CR1: () => ['Atendimento de médico, enfermeiro ou dentista nos últimos 6 meses para as pessoas identificadas pela eCR.'],
    CR2: () => ['Pré-natal das gestantes acompanhadas pela eCR com todos os itens da nota registrados no PEC.'],
    CR3: () => ['Testes de sífilis, HIV e hepatites B e C em 12 meses para as pessoas identificadas pela eCR.'],
    CR4: () => ['Cuidado das pessoas com tuberculose acompanhadas pela eCR com os itens A a D da nota registrados no PEC.'],
    'Q14.2.1': () => [
      'Confirmar a consulta na véspera (mensagem ou ligação do ACS).',
      'Encurtar o tempo entre a marcação e a consulta e liberar as vagas desmarcadas para a demanda do dia.',
    ],
    'Q12.2': () => ['Rever a divisão do território entre as equipes que passam de 4.000 pessoas vinculadas.'],
  };

  // ---------------------------------------------------------------- estado e dados
  const SEL = { visao: 'notas', periodo: '', abr: '', comp: '' };
  const lerUrl = () => {
    const p = new URLSearchParams(location.search);
    SEL.visao = ['notas', 'solucoes', 'combinada'].includes(p.get('visao')) ? p.get('visao') : 'notas';
    SEL.periodo = p.get('periodo') || '';
    SEL.abr = p.get('abr') || '';
    SEL.comp = p.get('comp') || '';
  };
  const gravarUrl = () => {
    const q = { visao: SEL.visao, periodo: SEL.periodo, abr: SEL.abr };
    if (SEL.comp) q.comp = SEL.comp;
    history.replaceState(null, '', '?' + new URLSearchParams(q).toString());
  };

  async function carregar(m) {
    if (dados[m]) return;
    const r = await fetch('/api/v1/dados?partes=indicadores&competencia=' + m, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('dados de ' + m + ' (' + r.status + ')');
    dados[m] = (await r.json()).indicadores || [];
  }
  const mesesDoPeriodo = () => (ehQuad(SEL.periodo) ? COMPS.filter((m) => quadDoMes(m) === SEL.periodo) : [SEL.periodo]);
  const ultimoMes = () => mesesDoPeriodo().slice(-1)[0];
  // Evolução: os meses coletados do quadrimestre, até o último mês do período.
  const mesesEvolucao = () => COMPS.filter((m) => quadDoMes(m) === quadDoMes(ultimoMes()) && m <= ultimoMes());
  const comEquipe = (l) =>
    l.unidade && l.unidade !== 'Município' && l.equipe && l.equipe !== 'Município' && !/^sem equipe$/i.test(String(l.equipe).trim());

  // Abrangência: "" (município), "u:<unidade>" ou "e:<unidade>|<equipe>".
  function aplicarAbrangencia() {
    FILTRO_EQ = SEL.abr.startsWith('e:') ? SEL.abr.slice(2) : '';
    return SEL.abr.startsWith('u:') ? SEL.abr.slice(2) : '';
  }
  const nomeAbr = () =>
    !SEL.abr ? 'Município' : SEL.abr.startsWith('u:') ? SEL.abr.slice(2) : SEL.abr.slice(2).split('|').reverse().join(' · ');
  const umaEquipe = () => SEL.abr.startsWith('e:');

  // Comparativo (opcional): os mesmos indicadores calculados em outro período, da mesma abrangência.
  let CMP = new Map();
  function noPeriodo(per, fn) {
    const atual = SEL.periodo;
    SEL.periodo = per;
    try {
      return fn();
    } finally {
      SEL.periodo = atual;
    }
  }
  // Variação do resultado e sentido do conceito (1 subiu, -1 caiu, 0 igual) em relação ao período de comparação.
  function variacao(r) {
    const c = CMP.get(r.cod);
    if (!c || c.v == null || r.v == null) return null;
    const d = r.v - c.v;
    const n = r.tipo === 'contagem' ? 0 : casas(r.tipo, r.cod);
    const zero = Math.abs(d) < 0.5 / Math.pow(10, n);
    const txt = zero
      ? 'igual'
      : (d > 0 ? '+' : '−') +
        Math.abs(d).toLocaleString('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }) +
        (r.tipo === 'percentual' ? ' p.p.' : '');
    return { c, d, zero, txt, sent: r.k && c.k ? Math.sign(RANK[r.k] - RANK[c.k]) : 0 };
  }
  const classeVar = (x) => (x.sent > 0 ? 'sobe' : x.sent < 0 ? 'cai' : 'mesmo');
  // Equipes que mudaram de conceito entre os dois períodos.
  function equipesMudaram(r) {
    const c = CMP.get(r.cod);
    const out = { sobe: 0, cai: 0, n: 0 };
    if (!c) return out;
    const antes = new Map(c.eqs.map((e) => [e.unidade + '\u0001' + e.equipe, e.k]));
    r.eqs.forEach((e) => {
      const k0 = antes.get(e.unidade + '\u0001' + e.equipe);
      if (!k0 || !e.k) return;
      out.n++;
      if (RANK[e.k] > RANK[k0]) out.sobe++;
      else if (RANK[e.k] < RANK[k0]) out.cai++;
    });
    return out;
  }

  // ---------------------------------------------------------------- cálculo por indicador
  const tipoDe = (cod) => (window.CATALOGO[cod] || {}).tipo;
  const nomeDe = (cod) => nomeSem(cod, (window.CATALOGO[cod] || {}).nome || cod);
  const casas = (tipo, cod) => (tipo === 'razao' || FAIXA[cod] === 'm1' ? 2 : 1);
  function fmtV(v, tipo, cod) {
    if (v == null || isNaN(v)) return '–';
    if (tipo === 'percentual') return v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
    if (tipo === 'contagem') return num(v);
    const d = casas(tipo, cod);
    return v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  const grupoTotal = (cod, ms, un) => agregar(linhasDe(cod, ms, un), () => 'T').get(cod + '|T') || null;
  const mesesDoCod = (cod) => (NAO_SOMA_MESES.has(cod) ? [ultimoMes()] : mesesDoPeriodo());

  function calcular(cod, un) {
    const tipo = tipoDe(cod);
    const ms = mesesDoCod(cod);
    const ls = linhasDe(cod, ms, un);
    if (!ls.length) return null;
    const g = grupoTotal(cod, ms, un);
    if (!g) return null;
    const v = resultado(g, tipo);
    const eqs = [...agregar(ls.filter(comEquipe), (l) => l.unidade + '\u0001' + l.equipe).values()]
      .filter((x) => x.codigo === cod)
      .map((x) => {
        const [unidade, equipe] = x.rot.split('\u0001');
        const vv = resultado(x, tipo);
        return { unidade, equipe, v: vv, k: conceito(cod, vv) };
      })
      .filter((e) => e.v != null);
    const evo = NAO_SOMA_MESES.has(cod)
      ? []
      : mesesEvolucao().map((m) => {
          const gm = grupoTotal(cod, [m], un);
          return { m, v: gm ? resultado(gm, tipo) : null };
        });
    return {
      cod,
      tipo,
      v,
      k: conceito(cod, v),
      g,
      eqs,
      evo,
      praticas: praticas(cod, un, ms),
      obs: obsResultado(g, tipo).replace(/<[^>]+>/g, ''),
    };
  }

  // Boas práticas: quantas pessoas cumprem cada uma. C2/C3: quem fechou o ciclo nos meses do período; C4 a C6: o retrato
  // do último mês. C7 e CVAT: os subitens.
  function praticas(cod, un, ms) {
    if (SUBITENS[cod]) {
      return SUBITENS[cod]
        .map((s) => {
          const g = grupoTotal(s, ms, un);
          const v = g ? resultado(g, tipoDe(s)) : null;
          return v == null
            ? null
            : { letra: s.split('-').slice(1).join('-'), desc: nomeDe(s), valor: v, tipo: tipoDe(s), acao: ACAO_SUB[s], cod: s };
        })
        .filter(Boolean);
    }
    const P = PRATICAS[cod];
    if (!P) return null;
    let ls = linhasDe(cod, COORTE.has(cod) ? ms : [ultimoMes()], un);
    let base = 'pessoas acompanhadas no fim do período',
      coorte = false;
    if (COORTE.has(cod)) {
      const d = ls.filter((l) => l.recorte === 'desfecho');
      if (d.length) {
        ls = d;
        base = cod === 'C3' ? 'gestações que fecharam o ciclo' : 'crianças que fizeram 2 anos';
        coorte = true;
      } else {
        ls = ls.filter((l) => l.recorte !== 'desfecho');
        base = 'acompanhamento (sem a leitura de quem fecha o ciclo)';
      }
    }
    let n = 0;
    const feitos = {};
    let hEst = 0,
      temHEst = false;
    for (const l of ls) {
      n += l.denominador || 0;
      for (const [k, q] of Object.entries(l.itens || {})) feitos[k] = (feitos[k] || 0) + (q || 0);
      const e = (l.extras || {}).hEstimado;
      if (e && e.taxa != null && e.semH) {
        hEst += e.semH * e.taxa; // pessoas estimadas com o exame (a lista do PEC zera o 3º trimestre depois do 294º dia)
        temHEst = true;
      }
    }
    if (!n) return { n: 0, base, coorte, lista: [] };
    const lista = Object.entries(P).map(([k, [desc, acao]]) => {
      const f = Math.min(n, (feitos[k] || 0) + (cod === 'C3' && k === 'H' ? hEst : 0));
      return {
        letra: k,
        desc,
        acao,
        pct: (100 * f) / n,
        sem: Math.max(0, Math.round(n - f)),
        estimado: cod === 'C3' && k === 'H' && temHEst,
      };
    });
    return { n, base, coorte, lista };
  }
  const temPraticas = (r) => (Array.isArray(r.praticas) ? r.praticas.length > 0 : !!(r.praticas && r.praticas.n));

  // ---------------------------------------------------------------- o que falta para mudar de conceito
  const EPS = 1e-9;
  function bordas(cod) {
    const f = FAIXA[cod];
    if (f === 'bp') return [25, 50, 75];
    if (f === 'cvat') return [5, 7, 8.5];
    if (f === 'm1') return [1, 2, 3];
    if (FAIXAX[cod]) return [...new Set(FAIXAX[cod].flatMap(([a, b]) => [a, b]).filter((x) => x > 0 && x < 1e8))].sort((a, b) => a - b);
    return [];
  }
  const escala = (cod) =>
    FAIXA[cod] === 'bp' ? 100 : FAIXA[cod] === 'cvat' ? 10 : FAIXA[cod] === 'm1' ? 4 : Math.max(...bordas(cod), 0) * 1.25 || 100;
  const teto = (cod, tipo) =>
    cod === 'B4' ? Infinity : FAIXA[cod] === 'cvat' ? 10 : FAIXA[cod] === 'bp' || tipo === 'percentual' ? 100 : Infinity;
  // Primeira fronteira, num sentido, em que o conceito muda. inclusivo: o valor da fronteira já é do conceito seguinte.
  function mudanca(cod, v, dir) {
    const k0 = conceito(cod, v);
    const es = bordas(cod)
      .filter((e) => (dir > 0 ? e >= v : e <= v))
      .sort((a, b) => dir * (a - b));
    for (const e of es) {
      const kNa = conceito(cod, e),
        kAlem = conceito(cod, e + dir * EPS);
      if (kNa === k0 && kAlem === k0) continue;
      return { e, dir, k: kNa !== k0 ? kNa : kAlem, inclusivo: kNa !== k0 };
    }
    return null;
  }
  // Conceito melhor mais próximo (nos dois sentidos: C1, B3 e B5 pioram também quando passam da faixa).
  function alvo(cod, v) {
    const k0 = conceito(cod, v);
    return (
      [1, -1]
        .map((d) => mudanca(cod, v, d))
        .filter((x) => x && RANK[x.k] > RANK[k0])
        .sort((a, b) => Math.abs(a.e - v) - Math.abs(b.e - v))[0] || null
    );
  }
  // Limites para não cair de conceito (abaixo e, nas faixas que pioram dos dois lados, acima).
  function limites(cod, v) {
    const k0 = conceito(cod, v),
      out = {};
    for (const d of [1, -1]) {
      let x = v;
      for (let i = 0; i < 8; i++) {
        const m = mudanca(cod, x, d);
        if (!m) break;
        if (RANK[m.k] < RANK[k0]) {
          out[d > 0 ? 'cima' : 'baixo'] = m;
          break;
        }
        x = m.inclusivo ? m.e : m.e + d * 2 * EPS;
      }
    }
    return out;
  }
  // Texto de uma condição. papel "alvo": passar da fronteira; papel "manter": ficar deste lado dela.
  function clausula(x, f, papel, tipo, cod) {
    const xs = fmtV(x, tipo, cod);
    if (papel === 'alvo') return f.dir > 0 ? (f.inclusivo ? 'a partir de ' : 'acima de ') + xs : (f.inclusivo ? 'até ' : 'abaixo de ') + xs;
    return f.dir < 0 ? (f.inclusivo ? 'acima de ' : 'a partir de ') + xs : (f.inclusivo ? 'abaixo de ' : 'até ') + xs;
  }
  const noMes = (n) => (n === 1 ? 'no mês que falta' : 'nos ' + n + ' meses que faltam');
  // Quadrimestre: meses com resultado até agora (soma e quantidade) e meses que ainda vêm até o fim do quadrimestre.
  function estadoQuad(r) {
    const vs = (r.g.porMes || [r.g]).map((x) => resultado(x, r.tipo)).filter((x) => x != null);
    const fim = Number(SEL.periodo.slice(-1)) * 4;
    return { S: vs.reduce((a, b) => a + b, 0), kv: vs.length, resta: Math.max(0, fim - Number(ultimoMes().slice(5, 7))) };
  }
  // Metas do indicador: para subir de conceito e para não cair. No quadrimestre em curso, a média necessária nos meses que
  // faltam (o resultado é a média dos resultados mensais).
  function metas(r) {
    if (!r.k || r.v == null || !bordas(r.cod).length) return null;
    const a = r.k === 'o' ? null : alvo(r.cod, r.v);
    const lim = r.k === 'r' ? {} : limites(r.cod, r.v);
    const out = { sobe: null, manter: null, encerrado: false };
    const T = teto(r.cod, r.tipo);
    if (!ehQuad(SEL.periodo)) {
      if (a) out.sobe = { k: a.k, viavel: true, texto: clausula(a.e, a, 'alvo', r.tipo, r.cod), gap: Math.abs(a.e - r.v) / escala(r.cod) };
      const p = ['baixo', 'cima'].filter((l) => lim[l]).map((l) => clausula(lim[l].e, lim[l], 'manter', r.tipo, r.cod));
      if (p.length) out.manter = { texto: p.join(' e ') };
      return out;
    }
    const q = estadoQuad(r);
    if (!q.resta || !q.kv) {
      out.encerrado = !q.resta;
      if (a)
        out.sobe = {
          k: a.k,
          viavel: true,
          proximo: !q.resta,
          texto: 'média ' + clausula(a.e, a, 'alvo', r.tipo, r.cod),
          gap: Math.abs(a.e - r.v) / escala(r.cod),
        };
      return out;
    }
    const nec = (e) => (e * (q.kv + q.resta) - q.S) / q.resta;
    if (a) {
      const m = nec(a.e);
      const viavel = a.dir > 0 ? m < T || (a.inclusivo && m <= T) : m > 0 || (a.inclusivo && m >= 0);
      out.sobe = {
        k: a.k,
        viavel,
        texto: viavel
          ? 'média ' + clausula(Math.min(Math.max(m, 0), T), a, 'alvo', r.tipo, r.cod) + ' ' + noMes(q.resta)
          : 'não é mais alcançável neste quadrimestre',
        gap: viavel ? Math.max(0, (m - r.v) * a.dir) / escala(r.cod) : Infinity,
      };
    }
    const p = [];
    if (lim.baixo) {
      const m = nec(lim.baixo.e);
      if (m >= 0) p.push(clausula(m, lim.baixo, 'manter', r.tipo, r.cod));
    }
    if (lim.cima) {
      const m = nec(lim.cima.e);
      if (m <= T) p.push(clausula(Math.max(m, 0), lim.cima, 'manter', r.tipo, r.cod));
    }
    if (p.length) out.manter = { texto: 'média ' + p.join(' e ') + ' ' + noMes(q.resta) };
    else if (r.k !== 'r') out.manter = { texto: 'mantido com qualquer resultado ' + noMes(q.resta), folga: true };
    return out;
  }

  // ---------------------------------------------------------------- desenho
  const aconfK = (cod) => (A_CONFIRMAR.has(cod) ? '<sup class="ast">*</sup>' : '');
  const pill = (k, cod) => (k ? '<span class="k k-' + k + '">' + NOMEK[k] + (cod ? aconfK(cod) : '') + '</span>' : '');
  function regua(cod, v, tipo) {
    const f = FAIXA[cod];
    let seg = null,
      max = 100;
    if (f === 'bp')
      seg = [
        [0, 25, 'r'],
        [25, 50, 's'],
        [50, 75, 'b'],
        [75, 100, 'o'],
      ];
    else if (f === 'cvat')
      ((seg = [
        [0, 5, 'r'],
        [5, 7, 's'],
        [7, 8.5, 'b'],
        [8.5, 10, 'o'],
      ]),
        (max = 10));
    else if (f === 'm1')
      ((max = Math.max(4, (v || 0) * 1.1)),
        (seg = [
          [0, 1, 'r'],
          [1, 2, 's'],
          [2, 3, 'b'],
          [3, max, 'o'],
        ]));
    else if (FAIXAX[cod]) {
      max = Math.max(escala(cod), (v || 0) * 1.05);
      seg = FAIXAX[cod].filter(([a]) => a < max).map(([a, b, k]) => [a, Math.min(b, max), k]);
    }
    if (!seg) return '';
    const pos = v == null ? null : Math.max(0, Math.min(100, (100 * v) / max));
    const lims = seg.slice(1).map(([a]) => a);
    return (
      '<div class="regua">' +
      seg
        .map(
          ([a, b, k]) => '<span class="seg k-' + k + '" style="width:' + ((100 * (b - a)) / max).toFixed(3) + '%">' + NOMEK[k] + '</span>',
        )
        .join('') +
      lims
        .map((a) => '<span class="lim" style="left:' + ((100 * a) / max).toFixed(3) + '%">' + String(a).replace('.', ',') + '</span>')
        .join('') +
      (pos == null ? '' : '<i class="marca" style="left:' + pos.toFixed(3) + '%"><b>' + fmtV(v, tipo, cod) + '</b></i>') +
      '</div>'
    );
  }
  function evolucao(r) {
    const vs = r.evo.filter((e) => e.v != null);
    if (r.evo.length < 2 || !vs.length) return '';
    const max = Math.max(...vs.map((e) => e.v), bordas(r.cod).length ? escala(r.cod) : 0) || 1;
    return (
      '<div class="evo"><small>Evolução no quadrimestre</small><div class="barras">' +
      r.evo
        .map(
          (e) =>
            '<div class="bcol"><span class="bv">' +
            (e.v == null ? '–' : fmtV(e.v, r.tipo, r.cod)) +
            '</span><span class="b k-' +
            (conceito(r.cod, e.v) || 'x') +
            '" style="height:' +
            (e.v == null ? 0 : Math.max(1.5, (100 * e.v) / max)).toFixed(1) +
            '%"></span><span class="bm">' +
            mesCurto(e.m) +
            '</span></div>',
        )
        .join('') +
      '</div></div>'
    );
  }
  // Equipes em ordem de classificação: conceito e, dentro dele, valor.
  // Posição na faixa: o conceito e, dentro dele, a distância até o conceito melhor (serve às faixas que pioram dos dois lados).
  function posicao(cod, v) {
    const k = conceito(cod, v);
    if (!k) return bordas(cod).length ? -1 : v;
    if (k === 'o') return FAIXA[cod] === 'x' ? 3.5 : 3 + Math.min(0.999, v / escala(cod) / 2);
    const a = alvo(cod, v);
    return RANK[k] + Math.max(0, 0.999 - (a ? Math.abs(a.e - v) / escala(cod) : 1));
  }
  const ordemEquipes = (r) => r.eqs.slice().sort((a, b) => posicao(r.cod, b.v) - posicao(r.cod, a.v));
  function equipes(r, colunas) {
    const eqs = ordemEquipes(r);
    if (eqs.length < 2) return '';
    const max = Math.max(...eqs.map((e) => e.v), bordas(r.cod).length ? escala(r.cod) : 0) || 1;
    const linhas = Math.ceil(eqs.length / (colunas || 1));
    return (
      '<div class="eqs' +
      (colunas > 1 ? ' grade ' + (eqs.length <= 24 ? 'g-l' : eqs.length <= 40 ? 'g-m' : 'g-s') : '') +
      '"' +
      (colunas > 1 ? ' style="grid-template-rows:repeat(' + linhas + ',auto)"' : '') +
      '>' +
      (colunas > 1 ? '' : '<small>Equipes</small>') +
      eqs
        .map(
          (e) =>
            '<div class="eq"><span class="en">' +
            esc(e.equipe) +
            (SEL.abr.startsWith('u:') ? '' : '<em>' + esc(e.unidade) + '</em>') +
            '</span><span class="eb"><i class="k-' +
            (e.k || 'x') +
            '" style="width:' +
            Math.max(1, (100 * e.v) / max).toFixed(1) +
            '%"></i></span><span class="ev">' +
            fmtV(e.v, r.tipo, r.cod) +
            '</span></div>',
        )
        .join('') +
      '</div>'
    );
  }
  // Muitas equipes: na tela do indicador só a distribuição e as de menor resultado; a lista completa vem na tela seguinte.
  function resumoEquipes(r) {
    const c = { o: 0, b: 0, s: 0, r: 0 };
    r.eqs.forEach((e) => e.k && c[e.k]++);
    const tot = r.eqs.filter((e) => e.k).length || 1;
    const piores = prioritarias(r, 5);
    return (
      '<div class="dist"><small>' +
      r.eqs.length +
      ' equipes por conceito</small>' +
      ['o', 'b', 's', 'r']
        .map(
          (k) =>
            '<div class="dl"><span class="k k-' +
            k +
            '">' +
            NOMEK[k] +
            '</span><span class="eb"><i class="k-' +
            k +
            '" style="width:' +
            ((100 * c[k]) / tot).toFixed(1) +
            '%"></i></span><b>' +
            c[k] +
            '</b></div>',
        )
        .join('') +
      '</div>' +
      (piores.length
        ? '<div class="prio-l"><small>Menores resultados</small>' +
          piores
            .map(
              (e) =>
                '<div><span>' +
                esc(e.equipe) +
                '<em>' +
                esc(e.unidade) +
                '</em></span><b>' +
                fmtV(e.v, r.tipo, r.cod) +
                '</b>' +
                pill(e.k) +
                '</div>',
            )
            .join('') +
          '</div>'
        : '')
    );
  }
  // Equipes que puxam o resultado para baixo: conceito abaixo do conjunto ou, no mesmo conceito, valor abaixo dele.
  function prioritarias(r, n) {
    const ref = posicao(r.cod, r.v);
    return r.eqs
      .filter((e) => e.k && e.k !== 'o' && posicao(r.cod, e.v) < ref)
      .sort((a, b) => posicao(r.cod, a.v) - posicao(r.cod, b.v))
      .slice(0, n);
  }
  function listaPraticas(r, so) {
    const p = r.praticas;
    if (!p) return '';
    if (Array.isArray(p)) {
      return (
        '<div class="prat"><small>Itens da nota</small>' +
        p
          .map(
            (x) =>
              '<div class="pr sub"><span class="pl">' +
              esc(x.letra) +
              '</span><span class="pd">' +
              esc(x.desc) +
              '</span><span class="pb"><i style="width:' +
              Math.min(100, x.valor).toFixed(1) +
              '%"></i></span><span class="pv">' +
              fmtV(x.valor, x.tipo, x.cod) +
              '</span></div>',
          )
          .join('') +
        '</div>'
      );
    }
    if (!p.n) return '<p class="nota">Ninguém no grupo do período.</p>';
    const lista = so
      ? p.lista
          .slice()
          .sort((a, b) => a.pct - b.pct)
          .slice(0, so)
      : p.lista;
    return (
      '<div class="prat' +
      (lista.length <= 6 ? ' folga' : '') +
      '"><small>' +
      (so ? 'Práticas com menor cumprimento' : 'Boas práticas') +
      ' · ' +
      esc(p.base) +
      ': ' +
      num(p.n) +
      '</small>' +
      lista
        .map(
          (x) =>
            '<div class="pr"><span class="pl">' +
            x.letra +
            '</span><span class="pd">' +
            esc(x.desc) +
            (x.estimado ? ' <em>(estimado)</em>' : '') +
            '</span><span class="pb"><i style="width:' +
            x.pct.toFixed(1) +
            '%"></i></span><span class="pv">' +
            Math.round(x.pct) +
            '%' +
            (p.coorte ? '<em>' + num(p.n - x.sem) + ' de ' + num(p.n) + '</em>' : x.sem ? '<em>faltam ' + num(x.sem) + '</em>' : '') +
            '</span></div>',
        )
        .join('') +
      '</div>'
    );
  }
  // Ações para o indicador: as das práticas com mais gente sem cumprir (até 3) ou as do próprio indicador.
  function acoes(r) {
    const p = r.praticas;
    if (Array.isArray(p) && p.length) {
      return p
        .filter((x) => x.acao)
        .sort((a, b) => a.valor - b.valor)
        .slice(0, 3)
        .map((x) => ({ chave: x.letra, texto: x.acao, alvo: x.desc + ': ' + fmtV(x.valor, x.tipo, x.cod) }));
    }
    if (p && p.n) {
      return p.lista
        .filter((x) => x.pct < 95)
        .sort((a, b) => b.sem - a.sem || a.pct - b.pct)
        .slice(0, 3)
        .map((x) => ({
          chave: x.letra,
          texto: x.acao,
          alvo: x.desc + ': ' + (p.coorte ? num(x.sem) + ' de ' + num(p.n) + ' sem' : 'faltam ' + num(x.sem)),
        }));
    }
    return (ACAO[r.cod] ? ACAO[r.cod](r.v) : []).map((t) => ({ chave: '', texto: t, alvo: '' }));
  }
  function blocoMetas(r) {
    const m = metas(r);
    if (!m) return '';
    let h = '';
    if (m.sobe)
      h += m.sobe.viavel
        ? '<div class="meta"><small>' +
          (m.sobe.proximo ? 'No próximo quadrimestre, para chegar a ' : 'Para chegar a ') +
          NOMEK[m.sobe.k] +
          '</small><b>' +
          esc(m.sobe.texto) +
          '</b></div>'
        : '<div class="meta cinza"><small>' + NOMEK[m.sobe.k] + '</small><b>' + esc(m.sobe.texto) + '</b></div>';
    if (m.manter)
      h +=
        '<div class="meta ' +
        (m.manter.folga ? 'ok' : 'alerta') +
        '"><small>Para continuar ' +
        NOMEK[r.k] +
        '</small><b>' +
        esc(m.manter.texto) +
        '</b></div>';
    if (!m.sobe && r.k === 'o') h += '<div class="meta ok"><small>Ótimo</small><b>manter o que está funcionando</b></div>';
    return '<div class="metas">' + h + '</div>';
  }
  function blocoSolucoes(r, denso) {
    const ac = acoes(r).slice(0, denso ? 2 : 3);
    const pri = umaEquipe() ? [] : prioritarias(r, denso ? 3 : 5);
    return (
      '<div class="sol">' +
      blocoMetas(r) +
      (ac.length
        ? '<small>Ações propostas</small><ol class="acoes">' +
          ac
            .map(
              (a) =>
                '<li>' +
                (a.chave ? '<span class="pl">' + esc(a.chave) + '</span> ' : '') +
                esc(a.texto) +
                (a.alvo ? '<em>' + esc(a.alvo) + '</em>' : '') +
                '</li>',
            )
            .join('') +
          '</ol>'
        : '') +
      (pri.length
        ? '<small>Equipes prioritárias</small><div class="prio">' +
          pri.map((e) => '<span>' + esc(e.equipe) + ' <b>' + fmtV(e.v, r.tipo, r.cod) + '</b> ' + pill(e.k) + '</span>').join('') +
          '</div>'
        : '') +
      '</div>'
    );
  }
  const cabecalho = (r) => regua(r.cod, r.v, r.tipo);

  // ---------------------------------------------------------------- telas
  let COLETA = '';
  const NOTA_AST = '* B4: os limites da nota (0,25; 0,5; 1) foram lidos como proporção (25%, 50% e 100%); a nota não informa a escala.';
  const rodape = (nota) =>
    '<footer class="sf"><span>Painel APS · dados do PEC e-SUS' +
    (COLETA ? ' · coleta de ' + COLETA : '') +
    (nota ? ' · ' + esc(nota) : '') +
    '</span><span class="pg"></span></footer>';
  const FAIXA4 = '<div class="faixa4"><i></i><i></i><i></i><i></i></div>';
  // Tela geral: faixa de título no alto e o conteúdo embaixo.
  function tela(titulo, corpo, classe, nota) {
    return (
      '<section class="slide' +
      (classe ? ' ' + classe : '') +
      '"><header class="st"><h2>' +
      titulo +
      '</h2><span class="sab">' +
      esc(nomeAbr()) +
      '<br>' +
      esc(nomePeriodo(SEL.periodo)) +
      '</span></header><div class="sc">' +
      corpo +
      '</div>' +
      rodape(nota) +
      FAIXA4 +
      '</section>'
    );
  }
  // Tela de indicador: lombada azul à esquerda com o código, o nome, o resultado e o conceito; o detalhe fica à direita.
  function telaInd(r, corpo, classe, nota) {
    return (
      '<section class="slide ind' +
      (classe ? ' ' + classe : '') +
      '"><aside class="esp"><span class="ecod">' +
      esc(r.cod) +
      '</span><h2>' +
      esc(nomeDe(r.cod)) +
      '</h2><b class="evalor">' +
      fmtV(r.v, r.tipo, r.cod) +
      '</b>' +
      (r.k ? pill(r.k, r.cod) : r.v == null ? '<span class="k k-x">sem nota</span>' : '') +
      comparaLombada(r) +
      (r.obs ? '<span class="eobs">' + r.obs + '</span>' : '') +
      '<span class="eper">' +
      esc(nomeAbr()) +
      '<br>' +
      esc(nomePeriodo(SEL.periodo)) +
      '</span></aside><div class="lado"><div class="sc">' +
      corpo +
      '</div>' +
      rodape(nota) +
      '</div>' +
      FAIXA4 +
      '</section>'
    );
  }
  function comparaLombada(r) {
    const x = variacao(r);
    if (!x) return '';
    return (
      '<span class="ecmp"><b class="' +
      classeVar(x) +
      '">' +
      x.txt +
      '</b>' +
      esc(nomePeriodo(SEL.comp)) +
      ': ' +
      fmtV(x.c.v, r.tipo, r.cod) +
      (x.c.k ? ' · ' + NOMEK[x.c.k] : '') +
      '</span>'
    );
  }
  const NOMEV = { notas: 'Notas e acompanhamentos', solucoes: 'Soluções propostas', combinada: 'Notas e soluções propostas' };
  const MUNICIPAIS = ['Q14.2.1', 'Q12.2', 'S3', 'S4', 'VINC6A12', 'TERR-ATU', 'TERR-COMP', 'TERR-VIS', 'TERR-FA'];
  let PLANO = [];
  const chavePlano = () => 'apresentacao:plano:' + SEL.periodo + ':' + SEL.abr;

  function telaCapa() {
    return (
      '<section class="slide capa"><div class="cesq"><p class="sub">' +
      esc(NOMEV[SEL.visao]) +
      '</p><h1>Acompanhamento dos indicadores</h1><p class="abr">' +
      esc(nomeAbr()) +
      '<br>' +
      esc(nomePeriodo(SEL.periodo)) +
      (SEL.comp ? '<small>comparado com o ' + esc(nomeComp()) + '</small>' : '') +
      '</p><p class="fonte">Dados do PEC e-SUS lidos pelo Painel APS' +
      (COLETA ? ' (coleta de ' + COLETA + ')' : '') +
      ', com o método das notas técnicas do Ministério da Saúde. O resultado oficial é o publicado pelo Ministério.</p></div>' +
      '<div class="cdir"><img src="/img/cajamar-prefeitura.png" alt="Prefeitura de Cajamar"></div>' +
      FAIXA4 +
      '</section>'
    );
  }
  // Resumo em placar: uma linha por indicador, agrupadas por tipo de equipe, com o resultado, o conceito e as equipes em cada conceito.
  function telaResumo(res, un) {
    const porCod = new Map(res.map((r) => [r.cod, r]));
    const linha = (r) => {
      const d = umaEquipe() ? null : distEquipes(r.cod, linhasDe(r.cod, mesesDoCod(r.cod), un), r.tipo);
      const tot = d ? ['o', 'b', 's', 'r'].reduce((t, k) => t + (d.c[k] || 0), 0) : 0;
      return (
        '<div class="ln"><span class="lc k-' +
        (r.k || 'x') +
        '">' +
        esc(r.cod) +
        '</span><span class="lnm">' +
        esc(nomeDe(r.cod)) +
        '</span><span class="ld">' +
        (tot > 1
          ? ['o', 'b', 's', 'r']
              .filter((k) => d.c[k])
              .map((k) => '<i class="k-' + k + '" style="flex:' + d.c[k] + '" title="' + NOMEK[k] + '">' + d.c[k] + '</i>')
              .join('')
          : '') +
        '</span><b class="lv">' +
        fmtV(r.v, r.tipo, r.cod) +
        '</b>' +
        (r.k ? pill(r.k, r.cod) : '<span class="k k-x">' + (r.v == null ? 'aguardando' : 'sem faixa') + '</span>') +
        (SEL.comp ? ((x) => '<span class="lx ' + (x ? classeVar(x) : 'mesmo') + '">' + (x ? x.txt : '–') + '</span>')(variacao(r)) : '') +
        '</div>'
      );
    };
    const NOMEG = ['eSF e eAP', 'Vínculo e acompanhamento territorial', 'Saúde bucal', 'eMulti', 'Consultório na Rua'];
    const grupo = ([nome, cods]) => {
      const ls = cods.map((c) => porCod.get(c)).filter(Boolean);
      return ls.length
        ? '<div class="gr"><h3>' + esc(NOMEG[GRUPOS.findIndex((g) => g[1] === cods)] || nome) + '</h3>' + ls.map(linha).join('') + '</div>'
        : '';
    };
    const G = GRUPOS.slice(0, 5);
    const colunas = [
      [G[0], G[1]],
      [G[2], G[3], G[4]],
    ]
      .map((gs) => gs.map(grupo).join(''))
      .filter(Boolean);
    const ast = res.some((r) => A_CONFIRMAR.has(r.cod) && r.k);
    return tela(
      'Resumo do cofinanciamento federal',
      '<div class="placar c' +
        colunas.length +
        (SEL.comp ? ' cmp' : '') +
        '">' +
        colunas.map((c) => '<div>' + c + '</div>').join('') +
        '</div><p class="nota leg">' +
        ['o', 'b', 's', 'r'].map((k) => '<span class="k k-' + k + '">' + NOMEK[k] + '</span>').join(' ') +
        (umaEquipe() ? '' : ' A barra mostra quantas equipes estão em cada conceito.') +
        (SEL.comp
          ? ' À direita, a variação em relação ao ' + esc(nomeComp()) + ': em verde quando o conceito subiu, em vermelho quando caiu.'
          : '') +
        (ast ? ' ' + NOTA_AST : '') +
        '</p>',
      'resumo',
    );
  }
  const nomeComp = () => (ehQuad(SEL.comp) ? '' : 'mês de ') + nomePeriodo(SEL.comp);
  // Comparativo: cada indicador nos dois períodos, a variação e as equipes que mudaram de conceito.
  function telaComparativo(res) {
    const ls = res.filter((r) => variacao(r));
    if (!ls.length) return '';
    const comEq = !umaEquipe();
    const linha = (r) => {
      const x = variacao(r);
      const e = comEq ? equipesMudaram(r) : null;
      return (
        '<div class="cl"><span class="lc k-' +
        (r.k || 'x') +
        '">' +
        esc(r.cod) +
        '</span><span class="lnm">' +
        esc(nomeDe(r.cod)) +
        '</span><span class="cv">' +
        fmtV(x.c.v, r.tipo, r.cod) +
        (x.c.k ? pill(x.c.k) : '') +
        '</span><span class="cv"><b>' +
        fmtV(r.v, r.tipo, r.cod) +
        '</b>' +
        (r.k ? pill(r.k, r.cod) : '') +
        '</span><span class="lx ' +
        classeVar(x) +
        '">' +
        x.txt +
        '</span>' +
        (comEq
          ? '<span class="ce">' +
            (e.n > 0
              ? (e.sobe ? '<i class="sobe">▲ ' + e.sobe + '</i>' : '') + (e.cai ? '<i class="cai">▼ ' + e.cai + '</i>' : '') || '<i>–</i>'
              : '') +
            '</span>'
          : '') +
        '</div>'
      );
    };
    const sobe = ls.filter((r) => variacao(r).sent > 0).length,
      cai = ls.filter((r) => variacao(r).sent < 0).length;
    const cab =
      '<div class="cl cab"><span></span><span>Indicador</span><span>' +
      esc(rotuloCurto(SEL.comp)) +
      '</span><span>' +
      esc(rotuloCurto(SEL.periodo)) +
      '</span><span>Variação</span>' +
      (comEq ? '<span>Equipes</span>' : '') +
      '</div>';
    const meio = ls.length > 9 ? Math.ceil(ls.length / 2) : ls.length;
    const cols = [ls.slice(0, meio), ls.slice(meio)].filter((c) => c.length);
    const ast = ls.some((r) => A_CONFIRMAR.has(r.cod) && r.k);
    return tela(
      'Comparativo com o ' + esc(nomeComp()),
      '<p class="csum"><b class="sobe">' +
        sobe +
        '</b> ' +
        (sobe === 1 ? 'indicador subiu' : 'indicadores subiram') +
        ' de conceito, <b class="cai">' +
        cai +
        '</b> ' +
        (cai === 1 ? 'caiu' : 'caíram') +
        ' e <b>' +
        (ls.length - sobe - cai) +
        '</b> ' +
        (ls.length - sobe - cai === 1 ? 'manteve' : 'mantiveram') +
        '.</p><div class="comp c' +
        cols.length +
        (comEq ? '' : ' seq') +
        '">' +
        cols.map((c) => '<div>' + cab + c.map(linha).join('') + '</div>').join('') +
        '</div><p class="nota">' +
        (comEq ? 'Equipes: quantas subiram (▲) e quantas caíram (▼) de conceito entre os dois períodos. ' : '') +
        'Variação em verde quando o conceito subiu e em vermelho quando caiu.' +
        (ast ? ' ' + NOTA_AST : '') +
        '</p>',
      'comparativo',
    );
  }
  const rotuloCurto = (c) => (ehQuad(c) ? c.slice(-1) + 'º quad. ' + c.slice(0, 4) : mesCurto(c));
  function telaOndeAgir(res) {
    const perto = res
      .map((r) => ({ r, m: metas(r) }))
      .filter((x) => x.m && x.m.sobe && x.m.sobe.viavel && !x.m.sobe.proximo)
      .sort((a, b) => a.m.sobe.gap - b.m.sobe.gap)
      .slice(0, 6);
    const faltas = [];
    res.forEach((r) => {
      const p = r.praticas;
      if (p && !Array.isArray(p) && p.n && !p.coorte && !COORTE.has(r.cod))
        p.lista.forEach((x) => x.sem && faltas.push({ cod: r.cod, ...x, n: p.n }));
    });
    faltas.sort((a, b) => b.sem - a.sem);
    const apoio = new Map();
    if (!umaEquipe())
      res.forEach((r) =>
        r.eqs.forEach((e) => {
          if (!e.k) return;
          const ch = e.unidade + '\u0001' + e.equipe;
          const t = apoio.get(ch) || { unidade: e.unidade, equipe: e.equipe, r: 0, s: 0, cods: [] };
          if (e.k === 'r') (t.r++, t.cods.push(r.cod));
          else if (e.k === 's') t.s++;
          apoio.set(ch, t);
        }),
      );
    const eqsApoio = [...apoio.values()]
      .filter((t) => t.r || t.s)
      .sort((a, b) => b.r - a.r || b.s - a.s)
      .slice(0, 6);
    const col = (titulo, itens, vazio) =>
      '<div class="lista"><small>' + titulo + '</small>' + (itens.length ? itens.join('') : '<p class="nota">' + vazio + '</p>') + '</div>';
    return tela(
      'Onde agir primeiro',
      '<div class="g3">' +
        col(
          'Mais perto de subir de conceito',
          perto.map(
            ({ r, m }) =>
              '<div class="it"><span class="pl">' +
              esc(r.cod) +
              '</span><span><b>' +
              fmtV(r.v, r.tipo, r.cod) +
              '</b> ' +
              pill(r.k) +
              ' → ' +
              pill(m.sobe.k) +
              '<em>' +
              esc(m.sobe.texto) +
              '</em></span></div>',
          ),
          'Nenhum indicador com mudança de conceito ao alcance no período.',
        ) +
        col(
          'Mais pessoas sem a boa prática',
          faltas
            .slice(0, 7)
            .map(
              (x) =>
                '<div class="it"><span class="pl">' +
                esc(x.cod) +
                '</span><span><b>' +
                esc(x.letra) +
                ' · ' +
                esc(x.desc) +
                '</b><em>faltam ' +
                num(x.sem) +
                ' de ' +
                num(x.n) +
                ' (' +
                Math.round(100 - x.pct) +
                '%)</em></span></div>',
            ),
          'Sem práticas por pessoa nesta abrangência.',
        ) +
        (umaEquipe()
          ? ''
          : col(
              'Equipes com mais indicadores em Regular ou Suficiente',
              eqsApoio.map(
                (t) =>
                  '<div class="it"><span class="en2">' +
                  esc(t.equipe) +
                  (SEL.abr.startsWith('u:') ? '' : '<em>' + esc(t.unidade) + '</em>') +
                  '</span><span class="cts">' +
                  (t.r ? '<i class="k k-r">' + t.r + ' Regular</i>' : '') +
                  (t.s ? '<i class="k k-s">' + t.s + ' Suficiente</i>' : '') +
                  (t.cods.length ? '<em>Regular: ' + esc(t.cods.join(', ')) + '</em>' : '') +
                  '</span></div>',
              ),
              'Todas as equipes em Bom ou Ótimo.',
            )) +
        '</div>',
      'denso',
    );
  }
  function telasIndicador(r) {
    const titulo = esc(r.cod) + ' · ' + esc(nomeDe(r.cod));
    const nota = A_CONFIRMAR.has(r.cod) && r.k ? NOTA_AST : '';
    const P = temPraticas(r);
    const nEq = umaEquipe() ? 0 : r.eqs.length;
    const out = [];
    const telaEquipes = () =>
      tela(
        titulo + ' · equipes',
        equipes(r, nEq > 40 ? 3 : 2) + '<p class="nota">Equipes em ordem de conceito e de resultado; cor = conceito.</p>',
        'tela-eqs',
        nota,
      );
    if (SEL.visao === 'notas') {
      const inline = nEq <= 16;
      out.push(
        telaInd(
          r,
          '<div class="g2"><div>' +
            cabecalho(r) +
            (P ? listaPraticas(r) : evolucao(r)) +
            '</div><div>' +
            (P ? evolucao(r) : '') +
            (nEq < 2 ? '' : inline ? equipes(r) : resumoEquipes(r)) +
            '</div></div>',
          '',
          nota,
        ),
      );
      if (nEq > 16) out.push(telaEquipes());
    } else if (SEL.visao === 'solucoes') {
      out.push(
        telaInd(
          r,
          '<div class="g2"><div>' + cabecalho(r) + evolucao(r) + listaPraticas(r, 3) + '</div><div>' + blocoSolucoes(r) + '</div></div>',
          '',
          nota,
        ),
      );
    } else {
      const eqNaTela = nEq >= 2 && nEq <= (P ? 6 : 14);
      out.push(
        telaInd(
          r,
          '<div class="g3"><div>' +
            cabecalho(r) +
            evolucao(r) +
            (P && eqNaTela ? equipes(r) : '') +
            '</div><div>' +
            (P ? listaPraticas(r) : eqNaTela ? equipes(r) : '') +
            '</div><div>' +
            blocoSolucoes(r, true) +
            '</div></div>',
          'denso',
          nota,
        ),
      );
      if (nEq >= 2 && !eqNaTela) out.push(telaEquipes());
    }
    return out;
  }
  function telaMunicipal(mun) {
    const cards = mun
      .map((r) => {
        const cat = window.CATALOGO[r.cod] || {};
        const fora = r.cod === 'Q14.2.1' ? r.v > 19.59 : r.cod === 'Q12.2' ? r.eqs.some((e) => e.v > 4000) : false;
        return (
          '<div class="mun' +
          (fora ? ' alerta' : '') +
          '"><span class="cn">' +
          esc(nomeDe(r.cod)) +
          '</span><b class="cv">' +
          fmtV(r.v, r.tipo, r.cod) +
          '</b>' +
          (cat.meta ? '<span class="cm">Meta: ' + esc(cat.meta) + '</span>' : '') +
          (r.obs ? '<span class="cm">' + r.obs + '</span>' : '') +
          (SEL.visao !== 'notas' && fora && ACAO[r.cod] ? '<span class="ca">' + esc(ACAO[r.cod](r.v).join(' ')) + '</span>' : '') +
          '</div>'
        );
      })
      .join('');
    return tela(
      'Acompanhamento municipal',
      '<div class="muns">' +
        cards +
        '</div><p class="nota">Fora do cofinanciamento federal; borda vermelha = fora da meta de referência.</p>',
    );
  }
  function telaPlano(res) {
    const sugestoes = res
      .filter((r) => r.k && r.k !== 'o')
      .sort((a, b) => RANK[a.k] - RANK[b.k] || NOTAS.indexOf(a.cod) - NOTAS.indexOf(b.cod))
      .map((r) => {
        const a = acoes(r)[0];
        return a ? { ind: r.cod + ' · ' + nomeDe(r.cod), acao: a.texto, resp: '', prazo: '' } : null;
      })
      .filter(Boolean)
      .slice(0, 12);
    let salvo = null;
    try {
      salvo = JSON.parse(localStorage.getItem(chavePlano()) || 'null');
    } catch (_) {
      salvo = null;
    }
    PLANO = Array.isArray(salvo) ? salvo.filter((p) => p && typeof p === 'object') : sugestoes;
    if (!PLANO.length) PLANO = sugestoes.length ? sugestoes : [{ ind: '', acao: '', resp: '', prazo: '' }];
    return tela(
      'Plano de ação',
      '<table class="plano' +
        (PLANO.length > 8 ? ' cheio' : '') +
        '"><thead><tr><th>Indicador</th><th>Ação</th><th>Responsável</th><th>Prazo</th></tr></thead><tbody>' +
        PLANO.map(
          (p, i) =>
            '<tr data-i="' +
            i +
            '">' +
            ['ind', 'acao', 'resp', 'prazo'].map((c) => '<td contenteditable="true" data-c="' + c + '">' + esc(p[c]) + '</td>').join('') +
            '</tr>',
        ).join('') +
        '</tbody></table><div class="plano-rod"><button type="button" class="btn sec so-tela" id="maisLinha">+ linha</button><p class="nota">Clique numa célula para editar. O plano fica guardado neste navegador para esta abrangência e este período; para levar adiante, salve em PDF.</p></div>',
      'plano-tela',
    );
  }

  async function montar() {
    const un = aplicarAbrangencia();
    await Promise.all([...new Set(mesesEvolucao().concat(mesesDoPeriodo()))].map(carregar));
    const res = NOTAS.map((c) => calcular(c, un)).filter((r) => r && (r.v != null || SEM_DESFECHO[r.cod]));
    const mun = MUNICIPAIS.map((c) => calcular(c, un)).filter((r) => r && r.v != null);
    CMP = new Map();
    if (SEL.comp) {
      await Promise.all(noPeriodo(SEL.comp, () => [...new Set(mesesEvolucao().concat(mesesDoPeriodo()))]).map(carregar));
      noPeriodo(SEL.comp, () =>
        NOTAS.concat(MUNICIPAIS).forEach((c) => {
          const r = calcular(c, un);
          if (r) CMP.set(c, r);
        }),
      );
    }
    const coleta = mesesDoPeriodo()
      .flatMap((m) => (dados[m] || []).map((l) => l.coletadoEm))
      .filter(Boolean)
      .sort()
      .pop();
    COLETA = coleta ? new Date(coleta).toLocaleDateString('pt-BR') : '';
    const s = [telaCapa()];
    if (!res.length && !mun.length)
      s.push(tela('Sem dados', '<p class="vazio">Nenhum indicador com dados nesta abrangência e neste período.</p>'));
    if (res.length) s.push(telaResumo(res, un));
    if (res.length && SEL.comp) s.push(telaComparativo(res));
    if (res.length && SEL.visao !== 'notas') s.push(telaOndeAgir(res));
    res.forEach((r) => s.push(...telasIndicador(r)));
    if (mun.length) s.push(telaMunicipal(mun));
    if (SEL.visao !== 'notas' && res.length) s.push(telaPlano(res));
    const deck = $('deck');
    deck.innerHTML = s.join('');
    const total = deck.children.length;
    [...deck.children].forEach((el, i) => {
      const pg = el.querySelector('.pg');
      if (pg) pg.textContent = i + 1 + '/' + total;
    });
    ligarPlano();
    ajustar();
    ir(Math.min(ATUAL, total - 1));
  }
  function gravarPlano() {
    try {
      localStorage.setItem(chavePlano(), JSON.stringify(PLANO));
    } catch (_) {
      /* sem armazenamento no navegador: o plano vale até fechar a página */
    }
  }
  function ligarPlano() {
    const deck = $('deck');
    deck.querySelectorAll('.plano td[contenteditable]').forEach((td) =>
      td.addEventListener('input', () => {
        PLANO[Number(td.parentElement.dataset.i)][td.dataset.c] = td.textContent.trim();
        gravarPlano();
      }),
    );
    const mais = $('maisLinha');
    if (mais)
      mais.onclick = () => {
        PLANO.push({ ind: '', acao: '', resp: '', prazo: '' });
        gravarPlano();
        montar().then(() => {
          const td = $('deck').querySelector('.plano tbody tr:last-child td');
          if (td) td.focus();
        });
      };
  }

  // ---------------------------------------------------------------- navegação
  let ATUAL = 0;
  function ir(i) {
    const ss = [...$('deck').querySelectorAll('.slide')];
    if (!ss.length) return;
    ATUAL = Math.max(0, Math.min(ss.length - 1, i));
    ss.forEach((el, k) => el.classList.toggle('atual', k === ATUAL));
    $('pos').textContent = ATUAL + 1 + ' / ' + ss.length;
  }
  // A tela ocupa a altura da janela (16:9); ao passar de tela pelo teclado ou pelos botões, ela é trazida para a vista.
  function ajustar() {
    if (document.fullscreenElement) return ($('deck').style.width = '');
    const larg = $('palco').clientWidth - 28;
    $('deck').style.width = Math.min(larg, Math.max(480, ((window.innerHeight - 36) * 16) / 9)) + 'px';
  }
  window.addEventListener('resize', ajustar);
  document.addEventListener('fullscreenchange', ajustar);
  function passar(d) {
    ir(ATUAL + d);
    if (!document.fullscreenElement) $('palco').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  document.addEventListener('keydown', (e) => {
    if (e.target.isContentEditable || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) (e.preventDefault(), passar(1));
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) (e.preventDefault(), passar(-1));
    else if (e.key === 'Home') ir(0);
    else if (e.key === 'End') ir(1e9);
  });
  // Em tela cheia, um clique na metade direita avança e na esquerda volta (fora das células do plano e dos botões).
  $('palco').addEventListener('click', (e) => {
    if (!document.fullscreenElement || e.target.closest('[contenteditable], button, a')) return;
    ir(ATUAL + (e.clientX > window.innerWidth / 2 ? 1 : -1));
  });

  // Abrangência em cascata: o município é fixo; a unidade libera o campo das equipes dela.
  function opcoesAbrangencia() {
    const ls = (dados[ultimoMes()] || []).filter(comEquipe);
    const uns = [...new Set(ls.map((l) => l.unidade))].sort((a, b) => a.localeCompare(b, 'pt'));
    let un = SEL.abr.startsWith('u:') ? SEL.abr.slice(2) : SEL.abr.startsWith('e:') ? SEL.abr.slice(2).split('|')[0] : '';
    if (un && !uns.includes(un)) ((un = ''), (SEL.abr = ''));
    $('un').innerHTML =
      '<option value="">Todas as unidades</option>' + uns.map((u) => '<option value="' + esc(u) + '">' + esc(u) + '</option>').join('');
    $('un').value = un;
    const eqs = un ? [...new Set(ls.filter((l) => l.unidade === un).map((l) => l.equipe))].sort((a, b) => a.localeCompare(b, 'pt')) : [];
    $('eq').innerHTML =
      '<option value="">' +
      (un ? 'Todas as equipes da unidade' : 'Escolha a unidade') +
      '</option>' +
      eqs.map((e) => '<option value="' + esc(e) + '">' + esc(e) + '</option>').join('');
    $('eq').disabled = !un;
    let eq = SEL.abr.startsWith('e:') ? SEL.abr.slice(2).split('|').slice(1).join('|') : '';
    if (eq && !eqs.includes(eq)) ((eq = ''), (SEL.abr = un ? 'u:' + un : ''));
    $('eq').value = eq;
  }
  // Comparativo: opcional; só períodos do mesmo tipo (mês com mês, quadrimestre com quadrimestre).
  function opcoesComparativo() {
    const quad = ehQuad(SEL.periodo);
    const todos = (quad ? [...new Set(COMPS.map(quadDoMes))] : COMPS.slice())
      .sort()
      .reverse()
      .filter((p) => p !== SEL.periodo);
    const anterior = todos.find((p) => p < SEL.periodo);
    if (!todos.includes(SEL.comp)) SEL.comp = '';
    $('comp').innerHTML =
      '<option value="">Sem comparação</option>' +
      todos.map((p) => '<option value="' + p + '">' + nomePeriodo(p) + (p === anterior ? ' (anterior)' : '') + '</option>').join('');
    $('comp').value = SEL.comp;
    $('comp').disabled = !todos.length;
  }
  async function iniciar() {
    lerUrl();
    const r = await fetch('/api/v1/competencias', { credentials: 'same-origin' });
    COMPS = r.ok
      ? ((await r.json()).competencias || [])
          .map((c) => c.competencia)
          .filter((c) => /^\d{4}-\d{2}$/.test(c))
          .sort()
      : [];
    if (!COMPS.length) {
      $('deck').innerHTML = '<p class="vazio">Ainda não há coletas para apresentar.</p>';
      return;
    }
    const quads = [...new Set(COMPS.map(quadDoMes))].sort().reverse();
    $('periodo').innerHTML =
      '<optgroup label="Quadrimestre (média dos meses)">' +
      quads.map((q) => '<option value="' + q + '">' + nomePeriodo(q) + '</option>').join('') +
      '</optgroup>' +
      '<optgroup label="Mês">' +
      COMPS.slice()
        .reverse()
        .map((m) => '<option value="' + m + '">' + nomePeriodo(m) + '</option>')
        .join('') +
      '</optgroup>';
    if (!COMPS.includes(SEL.periodo) && !quads.includes(SEL.periodo)) SEL.periodo = quads[0];
    $('periodo').value = SEL.periodo;
    document.querySelectorAll('[name=visao]').forEach((i) => (i.checked = i.value === SEL.visao));
    await redesenhar();
  }
  async function redesenhar() {
    $('restaurar').hidden = SEL.visao === 'notas';
    $('deck').innerHTML = '<p class="vazio"><span class="carr">Montando a apresentação…</span></p>';
    try {
      await carregar(ultimoMes());
      opcoesAbrangencia();
      opcoesComparativo();
      gravarUrl();
      await montar();
    } catch (e) {
      $('deck').innerHTML =
        '<p class="vazio">Não foi possível montar a apresentação agora (' + esc(e.message || e) + '). Tente de novo em instantes.</p>';
    }
  }
  $('periodo').onchange = () => ((SEL.periodo = $('periodo').value), (ATUAL = 0), redesenhar());
  $('un').onchange = () => ((SEL.abr = $('un').value ? 'u:' + $('un').value : ''), (ATUAL = 0), redesenhar());
  $('eq').onchange = () => (
    (SEL.abr = $('eq').value ? 'e:' + $('un').value + '|' + $('eq').value : 'u:' + $('un').value),
    (ATUAL = 0),
    redesenhar()
  );
  $('comp').onchange = () => ((SEL.comp = $('comp').value), (ATUAL = 0), redesenhar());
  document.querySelectorAll('[name=visao]').forEach((i) => (i.onchange = () => ((SEL.visao = i.value), redesenhar())));
  $('ant').onclick = () => passar(-1);
  $('prox').onclick = () => passar(1);
  $('tela').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if ($('palco').requestFullscreen)
      $('palco')
        .requestFullscreen()
        .catch(() => {});
  };
  $('imprimir').onclick = () => window.print();
  $('restaurar').onclick = () => {
    try {
      localStorage.removeItem(chavePlano());
    } catch (_) {
      /* sem armazenamento */
    }
    montar();
  };
  iniciar();
})();
