// Pessoas que o doutor deixa entrar no painel, como a secretária. O login do próprio doutor fica nas variáveis da Vercel.
import { sql } from './banco.js';
import { config } from './config.js';
import { guardarSenha } from './seguranca.js';

const MAXIMO = 20;
const SENHA_CURTA = 'A senha precisa ter 12 caracteres ou mais.';
const senhaBoa = (s) => typeof s === 'string' && s.trim().length >= 12 && s.length <= 200;

export const listarUsuarios = () => sql('select id, nome, usuario from usuarios order by nome, id');

export async function criarUsuario(dados) {
  const nome = String(dados.nome || '').trim().slice(0, 80);
  const usuario = String(dados.usuario || '').trim().toLowerCase();
  if (!nome) return { erro: 'Preencha o nome.' };
  if (!/^[a-z0-9._@-]{3,40}$/.test(usuario)) return { erro: 'O usuário precisa ter de 3 a 40 letras, números, ponto ou traço, sem espaço nem acento.' };
  if (!senhaBoa(dados.senha)) return { erro: SENHA_CURTA };
  if (usuario === config().admin.usuario.toLowerCase()) return { erro: 'Este usuário já existe.' };
  if ((await listarUsuarios()).length >= MAXIMO) return { erro: `O painel aceita até ${MAXIMO} usuários.` };
  const [novo] = await sql('insert into usuarios (nome, usuario, senha_hash) values ($1, $2, $3) on conflict (usuario) do nothing returning usuario', [nome, usuario, await guardarSenha(dados.senha)]);
  return novo || { erro: 'Este usuário já existe.' };
}

/** Troca a senha e encerra as sessões abertas da pessoa. */
export async function trocarSenha(id, senha) {
  if (!senhaBoa(senha)) return { erro: SENHA_CURTA };
  const [u] = await sql('update usuarios set senha_hash = $2 where id = $1 returning usuario', [id, await guardarSenha(senha)]);
  if (u) await sql('delete from sessoes where usuario_id = $1', [id]);
  return u || {};
}

/** As sessões abertas saem junto (on delete cascade). */
export const removerUsuario = async (id) => (await sql('delete from usuarios where id = $1 returning usuario', [id]))[0] || {};
