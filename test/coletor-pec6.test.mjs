// Coletor APS (o .zip publicado) contra um PEC 6.0 simulado: formato novo das listas e trava contra listas vazias.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url);
const versao = readFileSync(new URL('painel/extensao.html', raiz), 'utf8').match(/coletor-aps-v([\d.]+)\.zip/)[1];
const cx = { setTimeout, clearTimeout, setImmediate, Uint8Array, ArrayBuffer, Promise, console };
cx.self = cx.window = cx.global = cx;
vm.runInNewContext(readFileSync(new URL('painel/js/vendor/jszip.min.js', raiz), 'utf8'), cx);
const zip = await cx.JSZip.loadAsync(Uint8Array.from(readFileSync(new URL(`painel/downloads/coletor-aps-v${versao}.zip`, raiz))));
const ler = (f) => zip.file(`coletor-aps/${f}`).async('string');
const manifesto = JSON.parse(await ler('manifest.json'));
const fontes = [];
for (const f of manifesto.content_scripts[0].js.filter((x) => !/classico|content\/content/.test(x))) fontes.push(await ler(f));

const HOJE = new Date();
const dia = (n) => {
  const d = new Date(HOJE);
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const comp = dia(0).slice(0, 7);
// Nomes que o PEC 6.0 recusa (mensagens reais do servidor em 28/12/2026).
const RECUSADOS = [
  'cidadaoConsolidado',
  'vacinasAplicadas',
  'visitaDomiciliar ',
  'ultimaRealizacaoCancerMama',
  'qtdPressaoArterial',
  'beneficiarioBolsaFamilia',
];
const vac = (grupo, nome, doses) => ({
  grupoImunobiologico: grupo,
  vacinas: doses.map(([dose, n], i) => ({ ordem: i, dose, dataAplicacao: dia(n), nome, sigla: '' })),
});
const visitas = { dataUltimasVisitasDomiciliares: [dia(20), dia(80)], qtdVisitasDomiciliares: 2 };
const comum = {
  cidadaoId: 1,
  sexoCidadao: 'FEMININO',
  identidadeGeneroCidadao: null,
  dataNascimentoCidadao: dia(365 * 55),
  microarea: '01',
  dataUltimoAtendimentoMedico: dia(30),
  dataUltimaMedicaoPressaoArterial: dia(30),
  dataUltimaMedicaoPeso: dia(30),
  dataUltimaMedicaoAltura: dia(30),
  cidadao: { id: 1 },
};
const PESSOAS = {
  DIABETES: {
    diabetes: {
      visitasDomiciliaresReportDto: visitas,
      dataUltimaConsulta: dia(30),
      dataUltimaMedicaoPesoAltura: dia(30),
      dataExameHemoglobinaGlicada: null,
      dataSolicitacaoHemoglobinaGlicada: dia(40),
      dataAvaliacaoPes: dia(30),
    },
  },
  HIPERTENSAO_ARTERIAL: {
    hipertensao: { visitasDomiciliaresReportDto: visitas, dataUltimaConsulta: dia(30), dataUltimaMedicaoPesoAltura: null },
  },
  PESSOA_IDOSA: {
    pessoaIdosa: {
      visitasDomiciliaresReportDto: visitas,
      quantidadeMedicoesSimultaneasPesoAltura: 1,
      vacinas: [vac('INFLUENZA', 'Vacina trivalente', [['Dose', 60]])],
    },
  },
  SAUDE_MULHER: {
    saudeMulher: {
      ultimaConsulta: dia(30),
      ultimaAvaliacaoCancerMama: null,
      ultimaSolicitacaoCancerMama: dia(90),
      ultimaAvaliacaoCancerColoUtero: null,
      ultimaSolicitacaoCancerColoUtero: null,
      ultimaAvaliacaoHpv: dia(365 * 4),
      vacinas: [],
    },
  },
  GESTANTE_PUERPERA: {
    preNatalPuerperio: {
      ultimaDum: dia(200),
      idadeGestacionalCronologicaEmDias: 200,
      atendimentosPreNatalPuerperio: { consultasPrimeirasDozeSemanas: 1 },
      vacinas: [vac('DTPA', 'dTpa', [['Dose', 40]])],
    },
  },
  DESENVOLVIMENTO_INFANTIL: {
    dataNascimentoCidadao: dia(600),
    desenvolvimentoInfantil: {
      consultas: {},
      visitasDomiciliares: {},
      vacinas: [
        vac('DIFTERIA_TETANO_PERTUSIS_HEPATITE_B_HAEMOPHILUS_INFLUENZA_B', 'Penta', [
          ['1ª Dose', 540],
          ['2ª Dose', 480],
          ['3ª Dose', 420],
        ]),
        vac('POLIOMELITE', 'VIP', [
          ['D1', 540],
          ['D2', 480],
          ['D3', 420],
        ]),
        vac('SARAMPO_CACHUMBA_RUBEOLA', 'SCR', [
          ['D1', 220],
          ['D2', 130],
        ]),
        vac('PNEUMOCOCICA', 'VPC10', [
          ['D1', 540],
          ['D2', 480],
        ]),
      ],
    },
  },
};

function montar({ vazio = false, semTema = null } = {}) {
  const pedidos = [];
  const fetch = async (_u, o) => {
    const { query, variables } = JSON.parse(o.body)[0];
    const resp = (data) => ({ ok: true, status: 200, json: async () => [{ data }] });
    const erro = (message) => ({ ok: true, status: 200, json: async () => [{ errors: [{ message }] }] });
    const pg = (content, totalElements = content.length) => ({
      content,
      pageInfo: { number: 0, totalPages: 1, totalElements, last: true },
    });
    const i = variables.input || {};
    if (query.includes('acompanhamentoCondicaoSaude(')) {
      pedidos.push(i);
      const ruim = RECUSADOS.find((c) => query.includes(c));
      if (ruim) return erro(`FieldUndefined: ${ruim}`);
      if ('condicaoMaternal' in i) return erro("field name 'condicaoMaternal' is not defined");
      if (i.tematica === 'GERAL') return resp({ acompanhamentoCondicaoSaude: pg([], vazio && i.periodoUltimoAtendimento ? 0 : 2000) });
      if ('gestacao' in i !== (i.tematica === 'GESTANTE_PUERPERA')) return erro('gestacao');
      const nada = vazio || semTema === i.tematica || i.identidadeGenero;
      return resp({ acompanhamentoCondicaoSaude: pg(nada ? [] : [{ ...comum, ...PESSOAS[i.tematica] }]) });
    }
    if (query.includes('sessao {'))
      return resp({ sessao: { acesso: { id: 1, unidadeSaude: { id: 6, nome: 'UBS Teste', cnes: '1' } }, profissional: { acessos: [] } } });
    if (query.includes('equipes('))
      return resp({ equipes: { content: [{ id: 9, nome: 'ESF Teste', ine: '0001', ativo: true, tipoEquipe: { sigla: 'ESF' } }] } });
    if (query.includes('acompanhamentoCidadaosVinculados(')) return resp({ acompanhamentoCidadaosVinculados: pg([], 2000) });
    return erro('consulta não simulada');
  };
  const c = { fetch, document: { cookie: '' }, setTimeout: (f) => setImmediate(f), clearTimeout, console, crypto, TextEncoder };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(fontes.join('\n;\n'), c);
  const op = { territorio: false, cvat: false, c7ItemC: false };
  return { c, pedidos, coletar: async () => JSON.parse(JSON.stringify(await c.COLETORES.porUnidade(comp, 'UBS Teste', null, op))) };
}
const linha = (r, cod) => r.linhas.find((l) => l.codigo === cod);

test('versão do pacote confere com a página de download', async () => {
  assert.equal(manifesto.version, versao);
  assert.match(await ler('shared/config.js'), new RegExp(`versao: '${versao.replaceAll('.', '\\.')}'`));
});

test('PEC 6.0: C2 a C7 lidas no formato novo', async () => {
  const r = await montar().coletar();
  assert.equal(r.incompleta, false, r.avisos.join('\n'));
  assert.equal(linha(r, 'C4').somaPontos, 100);
  assert.equal(linha(r, 'C5').somaPontos, 75); // sem peso e altura
  assert.equal(linha(r, 'C6').somaPontos, 100);
  assert.equal(linha(r, 'C3').itens.F, 1); // dTpa depois da 20ª semana
  assert.equal(linha(r, 'C2').itens.E, 1); // esquema completo, com a dose escrita de duas formas
  assert.deepEqual([linha(r, 'C7-A').numerador, linha(r, 'C7-A').denominador], [1, 1]); // teste de HPV há 4 anos
  assert.deepEqual([linha(r, 'C7-D').numerador, linha(r, 'C7-D').denominador], [1, 1]);
});

test('PEC sem os dados das listas: nada de C2 a C7 é gravado e a coleta fica incompleta', async () => {
  const r = await montar({ vazio: true }).coletar();
  assert.equal(r.incompleta, true);
  assert.deepEqual(r.linhas.map((l) => l.codigo).sort(), ['Q12.2', 'VINC6A12']);
  assert.match(r.avisos.join('\n'), /sem os dados das listas/);
});

test('uma lista temática vazia numa equipe grande não vira zero', async () => {
  const r = await montar({ semTema: 'DIABETES' }).coletar();
  assert.equal(r.incompleta, true);
  assert.equal(linha(r, 'C4'), undefined);
  assert.ok(linha(r, 'C5'));
});

test('quem fecha o ciclo: PEC vazio não gera linhas', async () => {
  const { c } = montar({ vazio: true });
  const r = await c.COLETORES.quemFechaCiclo(comp, 'UBS Teste', null);
  assert.equal(r.incompleta, true);
  assert.equal(r.linhas.length, 0);
});

test('peso e altura em dias diferentes só valem com medição simultânea registrada', () => {
  const { c } = montar();
  const reg = { dataUltimaMedicaoPeso: '2026-10-10', dataUltimaMedicaoAltura: '2026-03-01' };
  assert.equal(c.PEC6.pesoAltura(reg, { quantidadeMedicoesSimultaneasPesoAltura: 0 }), null);
  assert.equal(c.PEC6.pesoAltura(reg, { quantidadeMedicoesSimultaneasPesoAltura: 2 }), '2026-03-01');
});

test('bolsa família e datas da lista Geral chegam à CVAT', () => {
  const { c } = montar();
  const r = c.PEC6.registro({ cidadao: { id: 7 }, bolsaFamilia: { isBeneficiario: true } });
  assert.equal(r.cidadao.beneficiarioBolsaFamilia.isBeneficiario, true);
  assert.equal(r.cidadao.id, 7);
});
