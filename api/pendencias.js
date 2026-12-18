// Pendências de uma competência: o que ficou faltando ou parece inconsistente nos dados já gravados.
// Só lê (nada é alterado) e só devolve contagens e nomes de unidade; nenhum nome de profissional ou de paciente.
import { DENOMINADOR, CHAVE_EQUIPE, UNIDADE_EXIBIDA, LINHA_CONTA } from './vigente.js';
import { competencia, sqlCompetencias } from './util.js';

// Indicadores que dependem do tipo de equipe da unidade: a ausência pode ser normal.
const OPCIONAIS = /^(CR\d|M1$|M2$|B[1-6]$)/;
// Totais auxiliares que não são indicador (atividades coletivas por equipe, para o relatório Produção e notas).
const AUXILIARES = new Set(['COLET']);
// "Piso": o PEC só informa a data do último atendimento, então passar de 100% é esperado.
const PISO = new Set(['CVAT-ACO', 'CVAT-CAD']);
// Média (atendimentos por pessoa): passar de 1 é o esperado, não é inconsistência.
const MEDIA = new Set(['M1']);
// eMulti: as equipes ficam lotadas numa unidade, mas atendem todas; M1 e M2 são apurados para o município ("Município").
const MUNICIPAIS = /^(M1|M2)$/;
const MUNICIPIO = 'Município';
const NOTAS = {
  B2: 'O indicador conta registros sem vincular à primeira consulta; sem faixa oficial.',
  B4: 'O denominador vem de VINC6A12 (crianças de 6 a 12 anos vinculadas), lido na coleta por unidade.',
};

const vigentes = `
  SELECT ${UNIDADE_EXIBIDA()} AS unidade, i.codigo, i.numerador, ${DENOMINADOR()} AS denominador, i.soma_pontos, ROW_NUMBER() OVER (
    PARTITION BY i.codigo, i.recorte, ${CHAVE_EQUIPE()} ORDER BY e.coletado_em DESC, i.coleta_id DESC) AS ordem
  FROM indicador_equipe i JOIN etapa e ON e.coleta_id = i.coleta_id AND e.chave = i.etapa_chave
  WHERE i.competencia = ? AND e.status = 'ok' AND i.recorte = 'situacao' AND i.unidade IS NOT NULL AND i.unidade <> '' AND ${LINHA_CONTA()}`;

const mesAnterior = (d) => {
  const a = d.getUTCFullYear(),
    m = d.getUTCMonth(); // m: 0 a 11 do mês atual
  return m === 0 ? `${a - 1}-12` : `${a}-${String(m).padStart(2, '0')}`;
};
// Primeiro dia útil do mês (segunda a sexta; feriados não entram na conta).
const primeiroUtil = (d) => {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  while ([0, 6].includes(x.getUTCDay())) x.setUTCDate(x.getUTCDate() + 1);
  return x.getUTCDate();
};

// Regras puras (testáveis sem banco). Entrada já agregada por unidade.
export function analisar({ linhas, filas, agenda, horario, composicaoUnidades, temComposicao, comps, comp, agora }) {
  const achados = [];
  const add = (nivel, unidade, tema, texto) => achados.push({ nivel, unidade: unidade || 'Geral', tema, texto });
  const norm = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();

  const porUn = new Map();
  for (const l of linhas) {
    if (AUXILIARES.has(l.codigo)) continue;
    const k = norm(l.unidade);
    if (!porUn.has(k)) porUn.set(k, { nome: l.unidade, cods: new Map() });
    porUn.get(k).cods.set(l.codigo, l);
  }
  const todas = new Map();
  const reg = (n) => {
    if (n && !todas.has(norm(n))) todas.set(norm(n), n);
  };
  linhas.forEach((l) => reg(l.unidade));
  Object.keys(filas).forEach(reg);
  (composicaoUnidades || []).forEach(reg);
  const unidades = [...todas.values()].sort((a, b) => a.localeCompare(b, 'pt'));
  const pegar = (m, u) =>
    Object.entries(m)
      .filter(([k]) => norm(k) === norm(u))
      .reduce((t, [, n]) => t + n, 0);

  // 1) A competência chegou?
  const hoje = new Date(agora);
  const esperada = mesAnterior(hoje);
  if (comp === esperada || !comps.includes(esperada)) {
    const diasDesde = hoje.getUTCDate();
    if (!comps.includes(esperada) && diasDesde >= primeiroUtil(hoje))
      add(
        diasDesde > 10 ? 'erro' : 'atencao',
        null,
        'Competência',
        `A coleta de ${esperada.slice(5)}/${esperada.slice(0, 4)} ainda não foi recebida. O ideal é coletar no primeiro dia útil do mês.`,
      );
  }

  // 2) Indicadores por unidade
  const comDados = [...porUn.values()];
  const freq = {};
  comDados.forEach((u) =>
    u.cods.forEach((_, c) => {
      freq[c] = (freq[c] || 0) + 1;
    }),
  );
  const limite = Math.max(2, Math.ceil(comDados.length * 0.6));
  const esperados = Object.keys(freq).filter((c) => freq[c] >= limite && !OPCIONAIS.test(c));
  const opcionais = Object.keys(freq).filter((c) => OPCIONAIS.test(c));
  for (const u of unidades) {
    const d = porUn.get(norm(u));
    if (!d) {
      add('erro', u, 'Indicadores', 'Nenhum indicador por unidade foi recebido.');
      continue;
    }
    // No "Município" só se esperam os indicadores municipais (eMulti); nas unidades, só os de equipe da própria unidade.
    const ehMun = norm(u) === norm(MUNICIPIO);
    const faltam = ehMun ? [] : esperados.filter((c) => !d.cods.has(c)).sort();
    if (faltam.length)
      add('atencao', u, 'Indicadores ausentes', `Não recebidos (presentes na maioria das unidades): ${faltam.join(', ')}.`);
    const fo = opcionais.filter((c) => !d.cods.has(c) && MUNICIPAIS.test(c) === ehMun).sort();
    if (fo.length)
      add(
        'info',
        u,
        'Indicadores opcionais',
        ehMun
          ? `Sem dados de: ${fo.join(', ')} (eMulti, apurados para o município).`
          : `Sem dados de: ${fo.join(', ')}. Pode ser normal se a unidade não tem esse tipo de equipe (odontologia, eCR).`,
      );
  }
  // eMulti: atendem todas as unidades e são conferidas uma vez, para o município.
  if (comDados.length && !comDados.some((d) => [...d.cods.keys()].some((c) => MUNICIPAIS.test(c))))
    add('info', null, 'eMulti', 'Nenhum dado das eMulti (M1, M2) recebido nesta competência.');

  // 3) Valores suspeitos
  for (const d of comDados) {
    for (const l of d.cods.values()) {
      // A B4 tem conferência própria por eSB (resultado acima de 100% e denominador 0 inclusos), mais abaixo.
      if (l.soma_pontos || MEDIA.has(l.codigo) || l.codigo === 'B4') continue;
      const n = l.numerador || 0,
        dn = l.denominador || 0;
      const nota = NOTAS[l.codigo] ? ' ' + NOTAS[l.codigo] : '';
      if (dn === 0 && n > 0)
        add('atencao', d.nome, 'Valores suspeitos', `${l.codigo}: numerador ${n} com denominador 0 (resultado indisponível).${nota}`);
      else if (dn > 0 && n > dn)
        add(
          PISO.has(l.codigo) ? 'info' : 'atencao',
          d.nome,
          'Valores suspeitos',
          `${l.codigo}: numerador ${n} maior que o denominador ${dn} (${((100 * n) / dn).toFixed(1).replace('.', ',')}%).${PISO.has(l.codigo) ? ' Esperado: é um índice por piso.' : nota}`,
        );
    }
  }

  // 4) Filas, horários e composição
  const temFilas = Object.keys(filas).length > 0,
    temHorario = Object.keys(horario).length > 0;
  for (const u of unidades) {
    if (norm(u) === norm(MUNICIPIO)) continue; // agrupamento das eMulti, não é unidade
    if (temFilas) {
      if (!pegar(filas, u)) add('atencao', u, 'Filas e faltas', 'Nenhum médico ou enfermeiro com produção ou agenda recebido.');
      else if (!pegar(agenda, u))
        add('atencao', u, 'Filas e faltas', 'Profissionais recebidos, mas nenhuma agenda (dias até a próxima vaga).');
      if (temHorario && !pegar(horario, u)) add('atencao', u, 'Faltas por horário', 'Nenhuma grade de horários recebida.');
    }
    if (temComposicao && !(composicaoUnidades || []).some((n) => norm(n) === norm(u)))
      add('atencao', u, 'Composição', 'Unidade fora do quadro de composição desta competência.');
  }
  if (!temComposicao && comDados.length)
    add('atencao', null, 'Composição', 'A composição das equipes desta competência ainda não foi enviada.');
  if (!temFilas && comDados.length) add('atencao', null, 'Filas e faltas', 'Nenhum dado de filas e faltas recebido nesta competência.');
  else if (temFilas && !temHorario) add('info', null, 'Faltas por horário', 'Nenhuma grade de horários recebida nesta competência.');

  const ordem = { erro: 0, atencao: 1, info: 2 };
  achados.sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || a.unidade.localeCompare(b.unidade, 'pt') || a.tema.localeCompare(b.tema, 'pt'));
  return { unidades: unidades.length, achados };
}

// Conferência da B4 (escovação supervisionada), por equipe: só totais enviados pela extensão (v0.9.7+).
// atual/anterior: [{ unidade, equipe, ine, numerador, denominador, conferencia }] da competência e do mês anterior.
export const LIMITES_B4 = { mediaPorAtividade: 40, maiorAtividade: 60, semDocumento: 0.2, repeticao: 5, salto: 2, saltoMinimo: 30 };
// atual: linhas B4 da competência; anterior: do mês anterior; antes: dos meses anteriores a esse, do mais recente ao mais antigo.
// comp (AAAA-MM): a competência de "atual". Pela nota metodológica, a escovação pode ser feita em qualquer mês do
// quadrimestre (jan–abr, mai–ago, set–dez): mês zerado ou variação entre meses não é pendência; o que se confere é o
// quadrimestre até o mês, sem nenhuma escovação.
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export function conferirB4(atual, anterior = [], antes = [], comp = null) {
  const L = LIMITES_B4;
  const pct = (x) => (100 * x).toFixed(0) + '%';
  const arred = (x, c = 2) => (x === null ? null : Math.round(x * 10 ** c) / 10 ** c);
  const ant = new Map(anterior.map((l) => [l.ine || l.equipe, l]));
  const linhas = [],
    achados = [];
  const add = (nivel, l, texto) => {
    achados.push({ nivel, unidade: l.unidade || 'Geral', tema: 'Escovação (B4) · ' + (l.equipe || l.ine), texto });
    (l.achados = l.achados || []).push({ nivel, texto });
  };
  const chave = (l) => l.ine || l.equipe;
  const criancasDe = (l) => (l ? (l.conferencia ? l.conferencia.criancas : l.numerador) || 0 : null);
  const meses = [anterior, ...antes].map((m) => new Map(m.map((l) => [chave(l), l])));
  const pct100 = (n, d) => ((100 * n) / d).toFixed(1).replace('.', ',') + '%';
  // Meses do quadrimestre até a competência: o atual e os anteriores dentro do mesmo quadrimestre.
  const mes = comp ? Number(String(comp).slice(5, 7)) : null;
  const noQuad = mes ? (mes - 1) % 4 : 0; // quantos meses do quadrimestre vêm antes do atual
  const quadRotulo = mes
    ? MESES_CURTOS[mes - 1 - noQuad] + (noQuad ? '–' + MESES_CURTOS[mes - 1] : '') + '/' + String(comp).slice(0, 4)
    : null;
  // Conferências que valem com ou sem o detalhe da extensão: vínculo (denominador) e quadrimestre sem escovação.
  const geral = (r) => {
    if (!r.denominador && r.criancas > 0)
      add(
        'atencao',
        r,
        `${r.criancas} criança(s) escovada(s) e nenhuma criança de 6 a 12 anos vinculada lida (denominador 0); a B4 fica indisponível. Confira o vínculo da equipe e a coleta.`,
      );
    else if (r.denominador > 0 && r.criancas > r.denominador)
      add(
        'atencao',
        r,
        `${r.criancas} crianças escovadas para ${r.denominador} vinculadas (${pct100(r.criancas, r.denominador)}); confira se as atividades incluem crianças vinculadas a outras equipes ou se o vínculo das crianças está desatualizado.`,
      );
    if (!mes) return;
    // Soma das crianças de cada mês do quadrimestre (a mesma criança pode aparecer em mais de um mês).
    let soma = r.criancas,
      lidos = 1;
    for (const m of meses.slice(0, noQuad)) {
      const x = m.get(chave(r));
      if (!x) continue;
      soma += criancasDe(x);
      lidos++;
    }
    r.quadrimestre = quadRotulo;
    r.criancasQuadrimestre = soma;
    r.mesesQuadrimestre = lidos;
    if (soma === 0)
      add(
        'atencao',
        r,
        `nenhuma criança escovada no quadrimestre até agora (${quadRotulo}). A escovação pode ser feita em qualquer mês do quadrimestre; sem ela até o último mês, a B4 do quadrimestre fica zerada.`,
      );
  };
  for (const l of atual) {
    const c = l.conferencia;
    if (!c) {
      const r = {
        unidade: l.unidade,
        equipe: l.equipe,
        ine: l.ine,
        criancas: l.numerador || 0,
        denominador: l.denominador || 0,
        semConferencia: true,
      };
      linhas.push(r);
      geral(r);
      continue;
    }
    const a = ant.get(l.ine || l.equipe);
    const criancasAnt = a ? (a.conferencia ? a.conferencia.criancas : a.numerador) || 0 : null;
    const faixaTotal = (c.participacoesFaixa || 0) + (c.semDocumento || 0);
    const r = {
      unidade: l.unidade,
      equipe: l.equipe,
      ine: l.ine,
      criancas: c.criancas || 0,
      participacoesFaixa: c.participacoesFaixa || 0,
      atividades: c.atividades || 0,
      participacoes: c.participacoes || 0,
      vezesPorCrianca: c.criancas ? arred(c.participacoesFaixa / c.criancas) : null,
      mediaPorAtividade: c.atividades ? arred(c.participacoes / c.atividades, 1) : null,
      maiorAtividade: c.maiorAtividade || 0,
      semDocumento: c.semDocumento || 0,
      pctSemDocumento: faixaTotal ? arred((c.semDocumento || 0) / faixaTotal, 3) : null,
      criancasEmOutraEquipe: c.criancasEmOutraEquipe || 0,
      semDentista: c.semDentista || 0,
      semCbo: c.semCbo || 0,
      criancasMesAnterior: criancasAnt,
      denominador: l.denominador || 0,
    };
    linhas.push(r);
    geral(r);
    if (c.documentoNaoLido)
      add('atencao', r, 'o PEC não devolveu CPF nem CNS dos participantes no acesso usado; a B4 foi contada sem conferir o documento.');
    if (r.mediaPorAtividade !== null && r.mediaPorAtividade > L.mediaPorAtividade)
      add(
        'atencao',
        r,
        `média de ${r.mediaPorAtividade.toFixed(0)} participantes por atividade; confira se a lista de presença é de uma só sessão.`,
      );
    if (r.maiorAtividade > L.maiorAtividade)
      add(
        'atencao',
        r,
        `uma atividade com ${r.maiorAtividade} participantes; sessões muito grandes costumam ser registro de turma inteira ou de vários dias.`,
      );
    if (r.pctSemDocumento !== null && r.pctSemDocumento > L.semDocumento)
      add(
        'atencao',
        r,
        `${pct(r.pctSemDocumento)} das participações de 6 a 12 anos (${r.semDocumento}) sem CPF ou CNS válido; não contam na B4.`,
      );
    if (r.vezesPorCrianca !== null && r.vezesPorCrianca > L.repeticao)
      add(
        'info',
        r,
        `cada criança aparece em média ${r.vezesPorCrianca.toFixed(1).replace('.', ',')} vezes no mês; a B4 conta a criança uma vez.`,
      );
    if (r.criancasEmOutraEquipe)
      add(
        'info',
        r,
        `${r.criancasEmOutraEquipe} criança(s) também contada(s) em outra equipe no mês (atividade com profissionais de mais de uma eSB).`,
      );
    if (r.semCbo) add('info', r, `${r.semCbo} escovação(ões) sem profissional com CBO aceito pela nota; não contam.`);
    if (r.semDentista)
      add(
        'info',
        r,
        `${r.semDentista} escovação(ões) registrada(s) só por TSB ou ASB, sem cirurgião-dentista da equipe na atividade; contam na B4.`,
      );
  }
  // Mesmas atividades, participações e crianças em duas equipes no mesmo mês: provável registro duplicado.
  const comDados = linhas.filter((r) => !r.semConferencia && r.atividades > 0 && r.criancas > 0);
  for (const r of comDados) {
    const pares = comDados.filter(
      (o) => o !== r && o.atividades === r.atividades && o.participacoes === r.participacoes && o.criancas === r.criancas,
    );
    if (pares.length) {
      r.pares = pares.map((o) => o.equipe || o.ine);
      add(
        'atencao',
        r,
        `mesmos números de ${pares.map((o) => (o.equipe || o.ine) + ' (' + o.unidade + ')').join(', ')}: ${r.atividades} atividades, ${r.participacoes} participações e ${r.criancas} crianças; confira se as atividades foram lançadas com as duas equipes.`,
      );
    }
  }
  linhas.sort((x, y) => String(x.unidade).localeCompare(String(y.unidade), 'pt') || String(x.equipe).localeCompare(String(y.equipe), 'pt'));
  return { linhas, achados };
}

const anteriorDe = (comp) => {
  const [a, m] = comp.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
};

async function lerB4(ler, comp) {
  try {
    const rs = await ler(
      `SELECT unidade, equipe, ine, numerador, denominador, extras FROM (
         SELECT i.unidade, i.equipe, i.ine, i.numerador, ${DENOMINADOR()} AS denominador, i.extras, ROW_NUMBER() OVER (
           PARTITION BY i.recorte, ${CHAVE_EQUIPE()} ORDER BY e.coletado_em DESC, i.coleta_id DESC) AS ordem
         FROM indicador_equipe i JOIN etapa e ON e.coleta_id = i.coleta_id AND e.chave = i.etapa_chave
         WHERE i.competencia = ? AND e.status = 'ok' AND i.recorte = 'situacao' AND i.codigo = 'B4' AND ${LINHA_CONTA()}) WHERE ordem = 1`,
      comp,
    );
    return rs.map((r) => {
      let x = {};
      try {
        x = r.extras ? JSON.parse(r.extras) : {};
      } catch (_) {
        /* extras ilegíveis */
      }
      return {
        unidade: r.unidade,
        equipe: r.equipe,
        ine: r.ine,
        numerador: r.numerador,
        denominador: r.denominador,
        conferencia: x.conferencia || null,
      };
    });
  } catch (_) {
    return [];
  }
}

const leitor =
  (env) =>
  async (sql, ...p) =>
    (
      await env.DB.prepare(sql)
        .bind(...p)
        .all()
    ).results;

// Relatório "Conferência da B4": as linhas por eSB com os achados de cada uma e o número de crianças dos últimos 6 meses.
export async function conferenciaB4(env, pedido) {
  let comps = [];
  try {
    comps = (await env.DB.prepare(sqlCompetencias('indicador_equipe')).all()).results.map((r) => r.competencia);
  } catch (_) {
    /* nada coletado ainda */
  }
  const comp = pedido ? competencia(pedido) : comps[0] || mesAnterior(new Date());
  const ler = leitor(env);
  const ms = [comp];
  for (let i = 0; i < 5; i++) ms.push(anteriorDe(ms[ms.length - 1]));
  const dados = await Promise.all(ms.map((m) => lerB4(ler, m)));
  const r = conferirB4(dados[0], dados[1], dados.slice(2), comp);
  const chave = (l) => l.ine || l.equipe;
  const serie = (l) =>
    ms
      .slice()
      .reverse()
      .map((m, i) => {
        const x = dados[ms.length - 1 - i].find((y) => chave(y) === chave(l));
        return {
          competencia: m,
          criancas: x ? (x.conferencia ? x.conferencia.criancas : x.numerador) || 0 : null,
          denominador: x ? x.denominador || 0 : null,
        };
      });
  const linhas = r.linhas.map((l) => ({ ...l, achados: l.achados || [], serie: serie(l) }));
  const totais = { erro: 0, atencao: 0, info: 0 };
  r.achados.forEach((a) => {
    totais[a.nivel]++;
  });
  return {
    competencia: comp,
    competencias: comps,
    geradoEm: new Date().toISOString(),
    limites: LIMITES_B4,
    equipes: linhas.length,
    equipesComAchado: linhas.filter((l) => l.achados.some((a) => a.nivel !== 'info')).length,
    totais,
    linhas,
  };
}

export async function pendencias(env, pedido, agora = Date.now()) {
  let comps = [];
  try {
    comps = (await env.DB.prepare(sqlCompetencias('indicador_equipe')).all()).results.map((r) => r.competencia);
  } catch (_) {
    /* nada coletado ainda */
  }
  const comp = pedido ? competencia(pedido) : comps[0] || mesAnterior(new Date(agora));
  const ler = async (sql, ...p) =>
    (
      await env.DB.prepare(sql)
        .bind(...p)
        .all()
    ).results;

  const linhas = await ler(
    `SELECT unidade, codigo, SUM(numerador) AS numerador, SUM(denominador) AS denominador, SUM(soma_pontos) AS soma_pontos
     FROM (${vigentes}) WHERE ordem = 1 GROUP BY unidade, codigo`,
    comp,
  );
  const contar = (rs) => Object.fromEntries(rs.map((r) => [r.unidade, r.n]));
  let filas = {},
    agenda = {},
    horario = {};
  try {
    filas = contar(await ler('SELECT unidade, COUNT(*) AS n FROM fila_profissional WHERE competencia = ? GROUP BY unidade', comp));
    agenda = contar(
      await ler(
        'SELECT unidade, COUNT(*) AS n FROM fila_profissional WHERE competencia = ? AND agenda_lida_em IS NOT NULL GROUP BY unidade',
        comp,
      ),
    );
    horario = contar(await ler('SELECT unidade, COUNT(*) AS n FROM fila_horario WHERE competencia = ? GROUP BY unidade', comp));
  } catch (_) {
    /* tabelas de filas ainda não existem */
  }
  let c = null;
  try {
    c = await env.DB.prepare('SELECT dados FROM composicao WHERE competencia = ?').bind(comp).first();
  } catch (_) {
    /* tabela ainda não existe */
  }
  let composicaoUnidades = [];
  if (c) {
    try {
      composicaoUnidades = (JSON.parse(c.dados).unidades || []).map((u) => u.nome);
    } catch (_) {
      /* dados ilegíveis */
    }
  }

  const r = analisar({ linhas, filas, agenda, horario, composicaoUnidades, temComposicao: !!c, comps, comp, agora });
  const ants = [anteriorDe(comp)];
  for (let i = 0; i < 4; i++) ants.push(anteriorDe(ants[ants.length - 1]));
  const hist = await Promise.all(ants.map((m) => lerB4(ler, m)));
  const b4 = conferirB4(await lerB4(ler, comp), hist[0], hist.slice(1), comp);
  if (b4.achados.length) {
    const ordem = { erro: 0, atencao: 1, info: 2 };
    r.achados.push(...b4.achados);
    r.achados.sort(
      (a, b) => ordem[a.nivel] - ordem[b.nivel] || a.unidade.localeCompare(b.unidade, 'pt') || a.tema.localeCompare(b.tema, 'pt'),
    );
  }
  const totais = { erro: 0, atencao: 0, info: 0 };
  r.achados.forEach((a) => {
    totais[a.nivel]++;
  });
  return {
    competencia: comp,
    competencias: comps,
    geradoEm: new Date(agora).toISOString(),
    unidades: r.unidades,
    totais,
    achados: r.achados,
    b4: b4.linhas,
  };
}
