// Acesso a relatórios restritos: o administrador define que perfis abrem cada um. O administrador sempre tem acesso.
// Sem configuração gravada vale o padrão (administrador e gestor), igual ao comportamento anterior.
// A tabela se cria sozinha na primeira chamada.
import { ErroHttp, agora, lerJson } from './util.js';
import { exigirSessao, registrar } from './auth.js';

export const RELATORIOS_RESTRITOS = {
  b4: 'Conferência da B4 (saúde bucal)',
  profissionais: 'Relatório por profissional',
  filas: 'Filas e faltas',
};
const PADRAO = ['admin', 'gestor'];
const CONFIGURAVEIS = ['gestor', 'leitor'];

const SQL = `CREATE TABLE IF NOT EXISTS acesso_relatorio (
  relatorio TEXT PRIMARY KEY, perfis TEXT NOT NULL, atualizado_em TEXT NOT NULL, atualizado_por INTEGER)`;
const prontas = new WeakSet();
export async function garantirAcesso(env) {
  if (prontas.has(env.DB)) return;
  await env.DB.prepare(SQL).run();
  prontas.add(env.DB);
}

async function configuracao(env) {
  await garantirAcesso(env);
  const { results } = await env.DB.prepare('SELECT relatorio, perfis, atualizado_em, atualizado_por FROM acesso_relatorio').all();
  const gravado = new Map(results.map((r) => [r.relatorio, r]));
  return Object.keys(RELATORIOS_RESTRITOS).map((chave) => {
    const g = gravado.get(chave);
    let perfis = PADRAO;
    if (g) {
      try {
        perfis = ['admin', ...JSON.parse(g.perfis).filter((p) => CONFIGURAVEIS.includes(p))];
      } catch (_) {
        /* configuração ilegível: vale o padrão */
      }
    }
    return { chave, nome: RELATORIOS_RESTRITOS[chave], perfis, atualizadoEm: g ? g.atualizado_em : null, padrao: !g };
  });
}

// Chaves dos relatórios restritos que o perfil abre.
export async function relatoriosDoPerfil(env, perfil) {
  return (await configuracao(env)).filter((r) => r.perfis.includes(perfil)).map((r) => r.chave);
}

// Exige sessão com acesso a pelo menos um dos relatórios indicados; devolve o id do usuário.
export async function exigirRelatorio(req, env, chaves) {
  const s = await exigirSessao(req, env);
  if (s.usuario.perfil === 'admin') return s.usuario.id;
  const meus = await relatoriosDoPerfil(env, s.usuario.perfil);
  if (!chaves.some((c) => meus.includes(c))) throw new ErroHttp(403, 'Seu perfil não tem acesso a este relatório.');
  return s.usuario.id;
}

export async function listarAcesso(env) {
  return { relatorios: await configuracao(env), configuraveis: CONFIGURAVEIS };
}

// Corpo: { relatorios: { b4: ['gestor'], filas: ['gestor', 'leitor'], ... } }. Relatório ausente fica como está.
export async function gravarAcesso(req, env, quem) {
  const corpo = await lerJson(req);
  const pedido = corpo && corpo.relatorios;
  if (!pedido || typeof pedido !== 'object') throw new ErroHttp(400, 'Informe os perfis de cada relatório.');
  await garantirAcesso(env);
  const quando = agora(),
    feitos = [];
  for (const [chave, perfis] of Object.entries(pedido)) {
    if (!RELATORIOS_RESTRITOS[chave]) throw new ErroHttp(400, `Relatório desconhecido: ${chave}.`);
    if (!Array.isArray(perfis) || perfis.some((p) => !CONFIGURAVEIS.includes(p)))
      throw new ErroHttp(400, `Perfis inválidos em ${chave}. Use: ${CONFIGURAVEIS.join(', ')}.`);
    const lista = [...new Set(perfis)].sort();
    await env.DB.prepare(
      `INSERT INTO acesso_relatorio (relatorio, perfis, atualizado_em, atualizado_por) VALUES (?, ?, ?, ?)
       ON CONFLICT(relatorio) DO UPDATE SET perfis = excluded.perfis, atualizado_em = excluded.atualizado_em, atualizado_por = excluded.atualizado_por`,
    )
      .bind(chave, JSON.stringify(lista), quando, quem ?? null)
      .run();
    feitos.push(chave + ': admin' + (lista.length ? ', ' + lista.join(', ') : ''));
  }
  if (feitos.length) await registrar(env, quem, 'acesso_relatorios', feitos.join('; ').slice(0, 200), req);
  return listarAcesso(env);
}
