// Itens que os setores informam pelos formulários mensais: só o que a extensão não tira do PEC e-SUS.
// Cada item tem uma chave ("grupo:id"), o período que pede (mês ou quadrimestre), os campos e o setor sugerido.
import { METAS_PAS, VACINAS_PAS } from './itens-pas.js';

export const GRUPOS = {
  estadual: 'Cofinanciamento estadual (IGM SUS Paulista)',
  meta: 'Metas do PAS',
  vacina: 'Coberturas vacinais (13 vacinas do PAS)',
  siaps: 'Resultado oficial do SIAPS (cofinanciamento federal)',
};

// Metas do PAS que já vêm da coleta do PEC (fora do formulário), como em /lancamentos.
export const METAS_DO_PEC = ['1.7.1', '3.1.8', '3.1.9'];

const IMUNIZACAO = 'Coordenação de Imunização';
const VIGILANCIA = 'Vigilância (interface APS)';

const pct = (rot, extra = {}) => ({ id: 'valor', rot, un: '%', obrig: true, ...extra });
const mediana = { id: 'mediana', rot: 'Mediana estadual do período', un: '%', obrig: true };

// Cobertura da eSF não entra: vem do PEC (composição das equipes).
const ESTADUAIS = [
  { id: 'polio', nome: 'Cobertura vacinal: poliomielite (< 1 ano)', campos: [pct('Cobertura do quadrimestre'), mediana], sug: IMUNIZACAO },
  { id: 'penta', nome: 'Cobertura vacinal: penta (< 1 ano)', campos: [pct('Cobertura do quadrimestre'), mediana], sug: IMUNIZACAO },
  { id: 'pneumo', nome: 'Cobertura vacinal: pneumocócica (< 1 ano)', campos: [pct('Cobertura do quadrimestre'), mediana], sug: IMUNIZACAO },
  { id: 'triplice', nome: 'Cobertura vacinal: tríplice viral D1', campos: [pct('Cobertura do quadrimestre'), mediana], sug: IMUNIZACAO },
  { id: 'hpv', nome: 'Cobertura de HPV (9 a 14 anos)', campos: [pct('Cobertura do quadrimestre'), mediana], sug: IMUNIZACAO },
  {
    id: 'internacoes',
    nome: 'Internações por causas sensíveis à APS',
    campos: [
      { id: 'valor', rot: 'Valor do município no quadrimestre', un: '', obrig: true },
      { id: 'mediana', rot: 'Média estadual do período', un: '', obrig: true },
    ],
    sug: 'Avaliação e Controle',
  },
  { id: 'sifilis', nome: 'Gestantes com sífilis tratadas adequadamente', campos: [pct('Percentual tratado adequadamente')], sug: VIGILANCIA },
  {
    id: 'liraa',
    nome: 'LIRAa (Aedes aegypti)',
    campos: [{ id: 'valor', rot: 'O levantamento foi realizado?', tipo: 'simnao', obrig: true }],
    sug: 'Vigilância Ambiental (Zoonoses)',
  },
  {
    id: 'mortalidade',
    nome: 'Mortalidade infantil (janela de 3 anos)',
    campos: [
      { id: 'valor', rot: 'Taxa da janela atual (por mil nascidos vivos)', un: '', obrig: true },
      { id: 'quartil', rot: 'Quartil da janela atual (1 a 4)', tipo: 'quartil', obrig: true },
      { id: 'anterior', rot: 'Taxa da janela anterior (se ainda não lançada)', un: '', obrig: false },
      { id: 'quartilAnt', rot: 'Quartil da janela anterior (se ainda não lançado)', tipo: 'quartil', obrig: false },
    ],
    sug: VIGILANCIA,
  },
  {
    id: 'obito_materno',
    nome: 'Óbito materno no ano (vale ponto extra quando zero)',
    campos: [{ id: 'valor', rot: 'Número de óbitos maternos no ano até o fim do quadrimestre', un: '', obrig: true, inteiro: true }],
    sug: VIGILANCIA,
  },
  {
    id: 'alvo_menor1',
    nome: 'População-alvo: menores de 1 ano (estimativa do PEC)',
    campos: [{ id: 'valor', rot: 'População-alvo do ano', un: 'pessoas', obrig: true, inteiro: true }],
    sug: IMUNIZACAO,
  },
  {
    id: 'alvo_1ano',
    nome: 'População-alvo: crianças de 1 ano (estimativa do PEC)',
    campos: [{ id: 'valor', rot: 'População-alvo do ano', un: 'pessoas', obrig: true, inteiro: true }],
    sug: IMUNIZACAO,
  },
  {
    id: 'alvo_hpv',
    nome: 'População-alvo: HPV, 9 a 14 anos (estimativa do PEC)',
    campos: [{ id: 'valor', rot: 'População-alvo do ano', un: 'pessoas', obrig: true, inteiro: true }],
    sug: IMUNIZACAO,
  },
];

// Indicadores federais (cofinanciamento): o valor como aparece no SIAPS, no município, no mês.
const FEDERAIS = [
  ['C1', 'Mais acesso', '%'],
  ['C2', 'Cuidado no desenvolvimento infantil', 'nota'],
  ['C3', 'Cuidado na gestação e puerpério', 'nota'],
  ['C4', 'Cuidado da pessoa com diabetes', 'nota'],
  ['C5', 'Cuidado da pessoa com hipertensão', 'nota'],
  ['C6', 'Cuidado da pessoa idosa', 'nota'],
  ['C7', 'Cuidado da mulher na prevenção do câncer', 'nota'],
  ['CVAT', 'Vínculo e acompanhamento territorial', 'nota'],
  ['B1', 'Primeira consulta odontológica programada', '%'],
  ['B2', 'Tratamento odontológico concluído', '%'],
  ['B3', 'Taxa de exodontias', '%'],
  ['B4', 'Escovação supervisionada', '%'],
  ['B5', 'Procedimentos odontológicos preventivos', '%'],
  ['B6', 'Tratamento restaurador atraumático', '%'],
  ['M1', 'Média de atendimentos por pessoa (eMulti)', 'razão'],
  ['M2', 'Ações interprofissionais (eMulti)', '%'],
  ['CR1', 'Mais acesso à eCR', '%'],
  ['CR2', 'Cuidado na gestação (eCR)', 'nota'],
  ['CR3', 'Cuidado da pessoa com diabetes e/ou hipertensão (eCR)', 'nota'],
  ['CR4', 'Cuidado da pessoa idosa (eCR)', 'nota'],
];

let CACHE = null;
export function itensFormulario() {
  if (CACHE) return CACHE;
  const l = [];
  for (const e of ESTADUAIS)
    l.push({ chave: 'estadual:' + e.id, grupo: 'estadual', id: e.id, nome: e.nome, periodo: 'quadrimestre', campos: e.campos, sugestao: e.sug });
  for (const m of METAS_PAS) {
    if (METAS_DO_PEC.includes(m.id)) continue;
    const un = m.un === '%' ? '%' : m.un === 'n' ? '' : m.un;
    const rot = m.tipo === 'Soma' ? 'Realizado no mês' : 'Situação no fim do mês';
    l.push({
      chave: 'meta:' + m.id,
      grupo: 'meta',
      id: m.id,
      nome: m.id + ' · ' + m.meta,
      detalhe: m.ind + (m.tipo === 'Soma' ? ' (soma do ano: informe só o realizado no mês)' : ''),
      periodo: 'mes',
      campos: [{ id: 'valor', rot, un, obrig: true, escala: m.un === '%' ? 0.01 : 1 }],
      sugestao: m.resp,
    });
  }
  for (const v of VACINAS_PAS)
    l.push({
      chave: 'vacina:' + v,
      grupo: 'vacina',
      id: v,
      nome: v.replace(/^\d+\.\s*/, ''),
      periodo: 'mes',
      campos: [{ id: 'valor', rot: 'Cobertura vacinal no mês (dado do Ministério)', un: '%', obrig: true, escala: 0.01 }],
      sugestao: IMUNIZACAO,
    });
  for (const [cod, nome, un] of FEDERAIS)
    l.push({
      chave: 'siaps:' + cod,
      grupo: 'siaps',
      id: cod,
      nome: cod + ' · ' + nome,
      periodo: 'mes',
      campos: [{ id: 'valor', rot: 'Resultado do município no SIAPS', un: un === '%' ? '%' : '', obrig: true, nota: un }],
      sugestao: 'Apoio de Suporte à Rede e Dados',
    });
  CACHE = l;
  return l;
}
export const itemPorChave = (chave) => itensFormulario().find((i) => i.chave === chave) || null;
