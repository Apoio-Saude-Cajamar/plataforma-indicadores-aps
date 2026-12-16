// Painel APS · relatório (documento, tela e emissão). Script comum: usa as funções e dados declarados nos outros arquivos relatorio-*.js.
// ---------- documento ----------
const mesLong = (c) => {
  if (ehQuad(c)) return c.slice(-1) + 'º quadrimestre de ' + c.slice(0, 4);
  const [a, m] = c.split('-');
  return (
    ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][m - 1] +
    ' de ' +
    a
  );
};
// Período de referência da competência: o mês inteiro e o quadrimestre do cofinanciamento federal.
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function periodoRef(c) {
  if (ehQuad(c)) {
    const q = Number(c.slice(-1)),
      ms = mesesDe(c);
    return {
      mes: 'Média dos meses com coleta: ' + ms.map((x) => MESES_CURTOS[Number(x.slice(5)) - 1]).join(', ') + ' (' + ms.length + ' de 4)',
      quadrimestre: q + 'º quadrimestre de ' + c.slice(0, 4) + ' (' + MESES_CURTOS[(q - 1) * 4] + ' a ' + MESES_CURTOS[q * 4 - 1] + ')',
    };
  }
  const [a, m] = c.split('-').map(Number);
  const ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const q = Math.ceil(m / 4);
  return {
    mes: '01/' + String(m).padStart(2, '0') + '/' + a + ' a ' + ult + '/' + String(m).padStart(2, '0') + '/' + a,
    quadrimestre: q + 'º quadrimestre de ' + a + ' (' + MESES_CURTOS[(q - 1) * 4] + ' a ' + MESES_CURTOS[q * 4 - 1] + ')',
  };
}
// Datas em que os dados desta competência foram coletados do PEC (primeira e última etapa usada).
function datasColeta(comp) {
  const ds = mesesDe(comp)
    .flatMap((m) => [...(dados[m] || []), ...(ABS[m] || [])])
    .map((l) => l.coletadoEm)
    .filter(Boolean)
    .map((d) => new Date(d))
    .filter((d) => !isNaN(d))
    .sort((x, y) => x - y);
  if (!ds.length) return '—';
  const f = (d) => d.toLocaleDateString('pt-BR');
  return f(ds[0]) === f(ds[ds.length - 1]) ? f(ds[0]) : f(ds[0]) + ' a ' + f(ds[ds.length - 1]);
}
const SELAG = { unidades: new Set(), equipes: new Set() };
function montarSelAg() {
  const comp = $('comp').value,
    ab = $('ab').value,
    el = $('selAg');
  el.hidden = !($('tipo').value === 'agrupado' && ab !== 'municipio');
  if (el.hidden) return;
  painelSel(el, itensSel(comp, ab), SELAG[ab], () => {
    SELAG[ab] = new Set(marcadosDe(el));
    desenhar();
  });
}
function escoposDaTela(tipo, comp, un) {
  if (tipo === 'unidades') {
    const us = un ? [un] : unidadesDe(comp);
    return { lista: us.map((u) => escUnidade(comp, u)), abr: un || 'Todas as unidades, uma a uma' };
  }
  if (tipo === 'equipes') {
    let l = equipesDe(comp, un);
    const eq = $('eq').value;
    if (eq) l = l.filter((x) => x.u + '|' + x.e === eq);
    return { lista: l.map(escEquipe), abr: (un || 'Todas as unidades') + (eq ? ' · equipe selecionada' : ' · todas as equipes') };
  }
  const ab = $('ab').value;
  if (ab === 'municipio') return { lista: [escMunicipio()], abr: 'Município (consolidado)' };
  const sel = [...SELAG[ab]];
  if (ab === 'unidades') {
    const us = unidadesDe(comp).filter((u) => sel.includes(u));
    return { lista: us.length ? [escUnidades(us)] : [], abr: us.length + ' unidade(s), consolidado' };
  }
  const ts = equipesDe(comp, '').filter((t) => sel.includes(t.u + '|' + t.e));
  return { lista: ts.length ? [escEquipes(ts)] : [], abr: ts.length + ' equipe(s), consolidado' };
}
function moldura(tipo, comp, abr, corpo) {
  const quando = new Date();
  const id =
    'PAPS-' + comp.replace('-', '') + '-' + tipo.slice(0, 3).toUpperCase() + '-' + quando.toISOString().slice(0, 16).replace(/\D/g, '');
  // O estadual não usa a competência do PEC: vale a parcela, o período avaliado e os lançamentos oficiais.
  const est = tipo === 'estadual';
  $('doc').innerHTML =
    '<div class="capa"><img src="/img/painelaps.svg" alt=""><div><div class="org">Painel APS · Secretaria de Saúde de Cajamar</div><h1>' +
    esc(TITULOS[tipo]) +
    '</h1></div></div>' +
    '<dl class="meta"><div><dt>' +
    (est ? 'Parcela' : 'Competência') +
    '</dt><dd>' +
    esc(est ? parcela.n : mesLong(comp)) +
    '</dd></div><div><dt>' +
    (est ? 'Período avaliado' : 'Período de referência') +
    '</dt><dd>' +
    (est
      ? esc(NOMEQ(parcela.p)) + '<br>comparado com o ' + esc(NOMEQ(parcela.ant))
      : esc(periodoRef(comp).mes) + '<br>' + esc(periodoRef(comp).quadrimestre)) +
    '</dd></div><div><dt>' +
    (est ? 'Origem dos valores' : 'Dados coletados do PEC em') +
    '</dt><dd>' +
    esc(est ? 'Lançamentos oficiais no Painel' : datasColeta(comp)) +
    '</dd></div><div><dt>Abrangência</dt><dd>' +
    esc(abr) +
    '</dd></div>' +
    '<div><dt>Emitido por</dt><dd>' +
    esc(USUARIO ? USUARIO.nome : '—') +
    (USUARIO ? ' (' + (PERFIL[USUARIO.perfil] || USUARIO.perfil) + ')' : '') +
    '</dd></div>' +
    '<div><dt>Emitido em</dt><dd>' +
    quando.toLocaleDateString('pt-BR') +
    ' às ' +
    quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
    '</dd></div>' +
    '<div><dt>Código do documento</dt><dd>' +
    id +
    '</dd></div><div><dt>Fonte</dt><dd>' +
    (est ? 'Lançamentos oficiais do IGM SUS Paulista (CIB 150/2025)' : 'PEC e-SUS APS (coleta pela extensão) e lançamentos oficiais') +
    '</dd></div></dl>' +
    corpo +
    '<div class="rodadoc"><b>Como ler este documento.</b> Os números são totais coletados do PEC e-SUS e calculados pelo Painel APS conforme as notas técnicas e as deliberações citadas; são uma prévia para acompanhamento, e o resultado oficial é o do Ministério da Saúde e da Secretaria de Estado da Saúde. Os indicadores de produção (atendimentos, procedimentos e atividades) contam o período de referência; os de acompanhamento de pessoas (por exemplo, C2 a C7 e CVAT) contam a janela da nota (em geral 12 meses) terminando no último dia da competência, sobre as pessoas vinculadas no dia da coleta. A C2 e a C3 contam só quem fecha o ciclo no mês (crianças que completam 2 anos; gestações que chegam ao 42º dia de puerpério, que sem baixa do parto no PEC é o 336º dia depois da DUM), pela leitura feita no começo do mês: sem a leitura, o mês fica “aguardando”; lido sem ninguém fechando o ciclo, fica fora da apuração; o valor pela situação de todas as pessoas aparece só como acompanhamento. No quadrimestre, o resultado de cada indicador federal é a média dos resultados mensais (NT nº 8/2026-DEAPS/SAPS/MS). Valores marcados com ≈ são aproximados e “piso” indica que o valor real é igual ou maior. A explicação de cada coleta e de cada cálculo está em Como coletamos e calculamos (rodapé do Painel). Este documento não contém dados de pacientes.</div>';
  document.title = 'Relatório · ' + TITULOS[tipo] + ' · ' + comp;
}

// Filtro por tipo de equipe: vale nos relatórios do cofinanciamento federal. Com ele, só entram os indicadores daquele
// tipo (por exemplo, B1 a B6 na saúde bucal) e, por consequência, só as unidades e equipes que os têm.
const COM_GRUPO = ['federal', 'regua', 'unidades', 'equipes', 'agrupado'];
const grupoSel = () => (COM_GRUPO.includes($('tipo').value) ? $('grupo').value : '');
const sufixoGrupo = () => (grupoSel() ? ' · só ' + $('grupo').selectedOptions[0].textContent : '');
function comGrupo(fn) {
  const g = grupoSel();
  if (!g) return fn();
  const cods = new Set(g.split(',').flatMap((i) => GRUPOS[+i][1]));
  const inteiro = {};
  for (const m of Object.keys(dados)) {
    inteiro[m] = dados[m];
    dados[m] = dados[m].filter((l) => cods.has(l.codigo));
  }
  try {
    return fn();
  } finally {
    for (const m of Object.keys(inteiro)) dados[m] = inteiro[m];
  }
}
// Opções do emissor (referência do município, legenda e série histórica): valem nos relatórios com régua.
const COM_OPC = ['regua', 'unidades', 'equipes', 'agrupado', 'profissionais'];
function lerOpcoes() {
  const tipo = $('tipo').value;
  $('opcoes').hidden = !COM_OPC.includes(tipo);
  $('lbOpRef').hidden = tipo === 'regua';
  // Fora desses relatórios as opções não aparecem e vale o padrão (com referência e legenda, sem série).
  const vale = COM_OPC.includes(tipo);
  OPC.ref = !vale || $('opRef').checked;
  OPC.leg = !vale || $('opLeg').checked;
  OPC.serie = vale && $('opSerie').checked;
  // Persistência e padrões entre equipes: só nos relatórios em ficha (unidade, equipe e agrupado).
  const ficha = ['unidades', 'equipes', 'agrupado'].includes(tipo);
  $('lbOpPers').hidden = $('lbOpPad').hidden = !ficha;
  OPC.pers = ficha && $('opPers').checked;
  OPC.pad = ficha && $('opPad').checked;
  // Resumo, fichas detalhadas e Ótimo em folha separada: nas fichas e no relatório por profissional.
  const comFicha = ficha || tipo === 'profissionais';
  $('lbOpRes').hidden = $('lbOpDet').hidden = !comFicha;
  OPC.resumo = comFicha && $('opRes').checked;
  OPC.det = !comFicha || $('opDet').checked || !$('opRes').checked;
  $('lbOpSep').hidden = !(comFicha && OPC.det);
  OPC.sep = !$('lbOpSep').hidden && $('opSep').checked;
}
// A série histórica usa meses anteriores à competência: carrega os que faltam antes de desenhar.
async function carregarSerie(comp) {
  await Promise.all(
    mesesSerie(comp)
      .filter((m) => !dados[m])
      .map(async (m) => {
        try {
          const d = await fetch('/api/v1/dados?partes=indicadores,absenteismo&competencia=' + m, { credentials: 'same-origin' });
          if (d.ok) {
            const j = await d.json();
            dados[m] = j.indicadores || [];
            ABS[m] = j.absenteismo || [];
          } else dados[m] = [];
        } catch (_) {
          dados[m] = [];
        }
      }),
  );
}
function desenhar() {
  $('lbGrupo').hidden = !COM_GRUPO.includes($('tipo').value);
  lerOpcoes();
  const comp = $('comp').value;
  if ((OPC.serie || OPC.pers) && comp && mesesSerie(comp).some((m) => !dados[m])) {
    carregarSerie(comp).then(desenhar);
    return;
  }
  comGrupo(desenharTudo);
}
function desenharTudo() {
  const tipo = $('tipo').value,
    comp = $('comp').value,
    un = $('un').value;
  $('pagina').textContent = '@page{size:A4 ' + ($('orient').value === 'paisagem' ? 'landscape' : 'portrait') + '}';
  $('lbParcela').hidden = !(tipo === 'estadual' || tipo === 'completo' || tipo === 'geral');
  $('lbUn').hidden = tipo === 'estadual' || tipo === 'agrupado';
  $('lbEq').hidden = tipo !== 'equipes';
  $('lbProf').hidden = $('lbCbo').hidden = $('opcProf').hidden = tipo !== 'profissionais';
  $('eq').disabled = $('prof').disabled = false;
  // Por profissional: unidade > equipe > ocupação (CBO) > profissional. A unidade libera as equipes dela e os profissionais; a equipe
  // e a ocupação escolhidas reduzem a lista de profissionais. A ocupação funciona também sem unidade (ex.: todos os médicos do município).
  if (tipo === 'profissionais') {
    $('lbEq').hidden = false;
    const daUn = profissionaisDe(un),
      eqs = [...new Set(daUn.map((p) => p.equipe || ''))].sort(ordPt),
      eqAtual = $('eq').value;
    $('eq').innerHTML =
      '<option value="">' +
      (un ? 'Todas (' + eqs.length + ')' : 'Escolha a unidade') +
      '</option>' +
      (un ? eqs.map((e) => '<option value="' + esc('=' + e) + '">' + esc(e || 'Sem equipe') + '</option>').join('') : '');
    $('eq').value = un && eqs.some((e) => '=' + e === eqAtual) ? eqAtual : '';
    $('eq').disabled = !un;
    const eqSel = $('eq').value,
      daEq = daUn.filter((p) => !eqSel || '=' + (p.equipe || '') === eqSel);
    // Ocupações presentes no recorte: primeiro as categorias inteiras, depois cada CBO, com a contagem.
    const cats = [...new Set(daEq.map((p) => p.categoria).filter(Boolean))].sort(ordPt),
      cbos = [...new Set(daEq.map((p) => p.cbo || '').filter(Boolean))].sort(ordPt),
      cboAtual = $('cbo').value;
    $('cbo').innerHTML =
      '<option value="">Todas (' +
      daEq.length +
      ')</option><optgroup label="Categoria">' +
      cats
        .map(
          (c) => '<option value="' + esc('cat:' + c) + '">' + esc(c) + ' (' + daEq.filter((p) => p.categoria === c).length + ')</option>',
        )
        .join('') +
      '</optgroup><optgroup label="Ocupação (CBO)">' +
      cbos
        .map(
          (c) => '<option value="' + esc('cbo:' + c) + '">' + esc(c) + ' (' + daEq.filter((p) => (p.cbo || '') === c).length + ')</option>',
        )
        .join('') +
      '</optgroup>';
    $('cbo').value = cats.some((c) => 'cat:' + c === cboAtual) || cbos.some((c) => 'cbo:' + c === cboAtual) ? cboAtual : '';
    const ps = daEq.filter(filtroCbo($('cbo').value)),
      atual = $('prof').value;
    $('prof').innerHTML =
      '<option value="">' +
      (un ? 'Todos (' + ps.length + ')' : 'Todos (' + ps.length + ') · escolha a unidade') +
      '</option>' +
      (un
        ? ps.map((p) => '<option value="' + esc(chaveProf(p)) + '">' + esc(p.nome + ' · ' + (p.categoria || '')) + '</option>').join('')
        : '');
    $('prof').value = un && ps.some((p) => chaveProf(p) === atual) ? atual : '';
    $('prof').disabled = !un;
  }
  $('lbAb').hidden = tipo !== 'agrupado';
  if (tipo === 'equipes') {
    const atual = $('eq').value;
    const l = equipesDe(comp, un);
    $('eq').innerHTML =
      '<option value="">Todas (' +
      l.length +
      ')</option>' +
      l.map((x) => '<option value="' + esc(x.u + '|' + x.e) + '">' + esc(x.u + ' · ' + x.e) + '</option>').join('');
    $('eq').value = l.some((x) => x.u + '|' + x.e === atual) ? atual : '';
  }
  $('selAg').hidden = !(tipo === 'agrupado' && $('ab').value !== 'municipio');
  if (!comp) {
    $('doc').innerHTML = '<p class="vazio">Ainda não há competências coletadas.</p>';
    return;
  }
  let corpo = '',
    abr = un || 'Município e todas as unidades';
  if (tipo === 'geral') corpo = secGeral(comp, un);
  if (tipo === 'federal' || tipo === 'completo') corpo += (tipo === 'completo' ? secGeral(comp, un, true) : '') + secFederal(comp, un);
  if (tipo === 'regua' || tipo === 'completo') corpo += secRegua(comp, un);
  if (tipo === 'unidades' || tipo === 'equipes' || tipo === 'agrupado') {
    const r = escoposDaTela(tipo, comp, un);
    abr = r.abr;
    corpo += r.lista.length
      ? secEscopos(
          comp,
          r.lista,
          introEsc(r.lista[0].ref) + (r.lista[0].lista ? ' <b>Consolidado:</b> ' + esc(r.lista[0].lista) + '.' : ''),
        )
      : '<h2>Relatório</h2><p class="vazio">' +
        (tipo === 'agrupado' ? 'Marque ao menos uma unidade ou equipe na lista acima.' : 'Sem dados nesta competência.') +
        '</p>';
  }
  if (tipo === 'profissionais') {
    const eqP = $('eq').value;
    corpo += secProfissionais(
      comp,
      un,
      $('prof').value,
      { abs: $('incAbs').checked, hor: $('incHor').checked, ocio: $('incOcio').checked, eq: $('incEq').checked },
      eqP ? eqP.slice(1) : null,
      $('cbo').value,
    );
    abr =
      (un || 'Todas as unidades') +
      (eqP ? ' · ' + (eqP.slice(1) || 'sem equipe') : '') +
      ($('cbo').value ? ' · ' + $('cbo').value.slice(4) : '') +
      ($('prof').value ? ' · profissional selecionado' : eqP ? ' · todos os profissionais da equipe' : ' · todos os profissionais');
  }
  if (tipo === 'b4') {
    if (pode('b4') && (!B4CONF || B4CONF.competencia !== ultimoMes(comp))) carregarB4(comp).then(desenhar);
    corpo += secConferenciaB4(comp, un);
    abr = (un || 'Todas as unidades') + ' · ' + mesLong(ultimoMes(comp));
  }
  if (tipo === 'estadual' || tipo === 'completo') corpo += secEstadual();
  if (tipo === 'municipal' || tipo === 'completo') corpo += secMunicipal(comp, un, tipo === 'completo');
  if (tipo === 'absenteismo' || tipo === 'completo') corpo += secAbsenteismo(comp, un);
  moldura(tipo, comp, tipo === 'estadual' ? 'Município' : abr + sufixoGrupo(), corpo);
}
async function carregarComp(comp) {
  if (!comp) return;
  await Promise.all(
    mesesDe(comp)
      .filter((m) => !dados[m])
      .map(async (m) => {
        try {
          const d = await fetch('/api/v1/dados?partes=indicadores,absenteismo&competencia=' + m, { credentials: 'same-origin' });
          if (d.ok) {
            const j = await d.json();
            dados[m] = j.indicadores || [];
            ABS[m] = j.absenteismo || [];
          }
        } catch (_) {}
      }),
  );
  const uns = [
    ...new Set(
      linhasComp(comp)
        .map((l) => l.unidade)
        .filter((u) => u && u !== 'Município'),
    ),
  ].sort();
  const atual = $('un').value;
  $('un').innerHTML = '<option value="">Todas</option>' + uns.map((u) => '<option>' + esc(u) + '</option>').join('');
  $('un').value = uns.includes(atual) ? atual : '';
  FILAS = null;
  if ($('tipo').value === 'b4') await carregarB4(comp);
  if (pode('filas') || pode('profissionais')) {
    try {
      const r = await fetch('/api/v1/filas?competencia=' + ultimoMes(comp), { credentials: 'same-origin' });
      if (r.ok) FILAS = await r.json();
    } catch (_) {}
  }
}
function csv() {
  const linhas = [];
  const lim = (s) => '"' + String(s).replace(/\s+/g, ' ').trim().replace(/"/g, '""') + '"';
  linhas.push([lim($('doc').querySelector('h1').textContent)].join(';'));
  linhas.push(['Competência', lim($('comp').value)].join(';'));
  linhas.push(['Período de referência', lim(periodoRef($('comp').value).mes), lim(periodoRef($('comp').value).quadrimestre)].join(';'));
  linhas.push(['Dados coletados do PEC em', lim(datasColeta($('comp').value))].join(';'));
  $('doc')
    .querySelectorAll('h2,h3,table.csv')
    .forEach((el) => {
      if (el.tagName === 'TABLE')
        el.querySelectorAll('tr').forEach((tr) => linhas.push([...tr.children].map((c) => lim(c.textContent)).join(';')));
      else {
        linhas.push('');
        linhas.push(lim(el.textContent));
      }
    });
  const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'painel-aps-' + $('tipo').value + '-' + $('comp').value + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function registrar(acao, tipo, detalhe) {
  try {
    fetch('/api/v1/relatorios/emissao', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        tipo: tipo || $('tipo').value,
        competencia: $('comp').value,
        formato: acao,
        unidade: detalhe !== undefined ? detalhe : $('un').value || null,
      }),
    });
  } catch (_) {}
}
async function iniciar() {
  const q = new URLSearchParams(location.search);
  try {
    const e = await fetch('/api/v1/auth/eu', { credentials: 'same-origin' });
    if (e.ok) {
      const j = await e.json();
      USUARIO = j.usuario ? { ...j.usuario, relatorios: j.relatorios || [] } : null;
    }
  } catch (_) {}
  // Relatórios restritos: só aparecem para os perfis que o administrador liberou (padrão: administrador e gestor).
  if (!pode('filas')) $('tipo').querySelector('option[value=absenteismo]').textContent = 'Absenteísmo (sem filas por equipe)';
  if (!pode('profissionais')) $('tipo').querySelector('option[value=profissionais]').remove();
  if (!pode('b4')) $('tipo').querySelector('option[value=b4]').remove();
  try {
    const r = await fetch('/api/v1/competencias', { credentials: 'same-origin' });
    if (r.status === 401) {
      location.replace('/entrar');
      return;
    }
    const lista = (await r.json()).competencias || [];
    COMPS = lista
      .map((c) => c.competencia)
      .sort()
      .reverse();
    TARDIAS = new Set(lista.filter((c) => coletaTardia(c.competencia, c.ultimaColetaEm)).map((c) => c.competencia));
  } catch (_) {}
  // Meses e, à parte, os quadrimestres com coleta (resultado = média dos meses, como na NT nº 8/2026-DEAPS/SAPS/MS).
  const QUADS = [...new Set(COMPS.map(quadDoMes))].sort().reverse();
  $('comp').innerHTML =
    '<optgroup label="Mês">' +
    COMPS.map((c) => '<option value="' + c + '">' + mesLong(c) + '</option>').join('') +
    '</optgroup><optgroup label="Quadrimestre (média dos meses)">' +
    QUADS.map((c) => '<option value="' + c + '">' + mesLong(c) + '</option>').join('') +
    '</optgroup>';
  const t = q.get('tipo');
  if (t && [...$('tipo').options].some((o) => o.value === t)) $('tipo').value = t;
  if (q.get('competencia') && (COMPS.includes(q.get('competencia')) || QUADS.includes(q.get('competencia'))))
    $('comp').value = q.get('competencia');
  $('parcela').innerHTML = PARCELAS.map((P, i) => '<option value="' + i + '">' + P.n + '</option>').join('');
  $('parcela').value = '2';
  try {
    const [a, b, v] = await Promise.all([
      fetch('/api/v1/estadual/lancamentos', { credentials: 'same-origin' }),
      fetch('/api/v1/composicao', { credentials: 'same-origin' }),
      fetch('/api/v1/vacinas-pec', { credentials: 'same-origin' }),
    ]);
    if (v.ok) VAC = (await v.json()).doses || [];
    if (a.ok) {
      LANC = (await a.json()).vigentes;
      ERRO = false;
    } else ERRO = true;
    if (b.ok) {
      const c = (await b.json()).composicao;
      NESF = c ? (c.unidades || []).reduce((t, u) => t + (u.equipes || []).filter((e) => e.tipo === 'ESF').length, 0) : null;
    }
    // parcela padrão: a mais recente com algum lançamento
    for (let i = PARCELAS.length - 1; i >= 0; i--) {
      if (LANC.some((l) => l.periodo === PARCELAS[i].p)) {
        parcela = PARCELAS[i];
        $('parcela').value = String(i);
        break;
      }
    }
  } catch (_) {
    ERRO = true;
  }
  if ([...$('grupo').options].some((o) => o.value === q.get('grupo'))) $('grupo').value = q.get('grupo');
  await carregarComp($('comp').value);
  comGrupo(montarSelAg);
  desenhar();
  // Padrão por tipo: o relatório por profissional abre no resumo de uma folha; os demais, nas fichas detalhadas.
  const padraoFicha = () => {
    const prof = $('tipo').value === 'profissionais';
    $('opRes').checked = prof;
    $('opDet').checked = !prof;
  };
  padraoFicha();
  if ($('tipo').value === 'profissionais') desenhar();
  $('tipo').onchange = () => {
    $('eq').value = '';
    padraoFicha();
    comGrupo(montarSelAg);
    desenhar();
  };
  $('grupo').onchange = () => {
    $('eq').value = '';
    SELAG.unidades.clear();
    SELAG.equipes.clear();
    comGrupo(montarSelAg);
    desenhar();
  };
  $('ab').onchange = () => {
    comGrupo(montarSelAg);
    desenhar();
  };
  $('eq').onchange = () => desenhar();
  [
    'opRef',
    'opLeg',
    'opSerie',
    'opPers',
    'opPad',
    'opSep',
    'opRes',
    'opDet',
    'prof',
    'cbo',
    'incAbs',
    'incHor',
    'incOcio',
    'incEq',
  ].forEach((id) => ($(id).onchange = () => desenhar()));
  $('orient').onchange = () => desenhar();
  $('un').onchange = () => {
    $('eq').value = '';
    desenhar();
  };
  $('comp').onchange = async () => {
    await carregarComp($('comp').value);
    SELAG.unidades.clear();
    SELAG.equipes.clear();
    comGrupo(montarSelAg);
    desenhar();
  };
  $('parcela').onchange = () => {
    parcela = PARCELAS[+$('parcela').value];
    desenhar();
  };
  $('imprimir').onclick = () => {
    registrar('pdf');
    window.print();
  };
  $('csv').onclick = () => {
    registrar('csv');
    csv();
  };
  // Lote: gera o PDF sem mostrar o resultado na tela; depois da impressão a tela volta ao que estava.
  const modo = () => document.querySelector('#fdlg [name=modo]:checked').value;
  const SELLOTE = { unidades: new Set(), equipes: new Set() };
  const montarLote = () => {
    const m = modo(),
      el = $('selLote');
    el.hidden = m === 'todos';
    $('erroLote').textContent = '';
    if (m === 'todos') return;
    comGrupo(() =>
      painelSel(el, itensSel($('comp').value, m), SELLOTE[m], () => {
        SELLOTE[m] = new Set(marcadosDe(el));
      }),
    );
  };
  $('lote').onclick = () => {
    const c = $('comp').value;
    comGrupo(() => {
      SELLOTE.unidades = new Set(unidadesDe(c));
      SELLOTE.equipes = new Set(equipesDe(c, '').map((t) => t.u + '|' + t.e));
    });
    montarLote();
    $('dlg').showModal();
  };
  document.querySelectorAll('#fdlg [name=modo]').forEach((r) => (r.onchange = montarLote));
  $('cancLote').onclick = () => $('dlg').close();
  $('geraLote').onclick = async () => {
    const comp = $('comp').value,
      m = modo(),
      sel = m === 'todos' ? [] : marcadosDe($('selLote'));
    const lista = comGrupo(() => listaLote(comp, m, sel, $('comMun').checked));
    if (!lista.length) {
      $('erroLote').textContent = 'Marque ao menos um item para gerar o PDF.';
      return;
    }
    $('dlg').close();
    $('pagina').textContent = '@page{size:A4 ' + ($('orient').value === 'paisagem' ? 'landscape' : 'portrait') + '}';
    const abr =
      {
        todos: 'Município, todas as unidades e equipes (individuais)',
        unidades: sel.length + ' unidade(s), individuais',
        equipes: sel.length + ' equipe(s), individuais',
      }[m] +
      ' · ' +
      lista.length +
      ' dossiê(s)';
    OPC.ref = $('opRef').checked;
    OPC.leg = $('opLeg').checked;
    OPC.serie = $('opSerie').checked;
    OPC.pers = $('opPers').checked;
    OPC.pad = $('opPad').checked;
    OPC.sep = $('opSep').checked;
    OPC.resumo = $('opRes').checked;
    OPC.det = $('opDet').checked || !$('opRes').checked;
    if (OPC.serie || OPC.pers) await carregarSerie(comp);
    comGrupo(() => moldura('lote', comp, abr + sufixoGrupo(), secEscopos(comp, lista, introEsc(lista.some((E) => E.ref)))));
    registrar('pdf', 'lote', (m + ' · ' + lista.length + ' dossiês').slice(0, 80));
    window.addEventListener('afterprint', () => desenhar(), { once: true });
    setTimeout(() => window.print(), 150);
  };
}
iniciar();
