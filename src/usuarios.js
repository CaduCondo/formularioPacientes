// Pessoas que o doutor deixa entrar no painel, como a secretária. O login do próprio doutor fica nas variáveis da Vercel.
import { sql } from './banco.js';
import { config } from './config.js';
import { erroDoCampo } from '../public/formularios.js';
import { enviarNovaSenha } from './email.js';
import { guardarSenha, hash, novoToken } from './seguranca.js';

const MAXIMO = 20;
const SENHA_CURTA = 'A senha precisa ter 12 caracteres ou mais.';
const senhaBoa = (s) => typeof s === 'string' && s.trim().length >= 12 && s.length <= 200;

export const listarUsuarios = () => sql('select id, nome, usuario, email, admin from usuarios order by nome, id');

export async function criarUsuario(dados) {
  const nome = String(dados.nome || '').trim().slice(0, 80);
  const usuario = String(dados.usuario || '').trim().toLowerCase();
  const email = String(dados.email || '').trim().toLowerCase();
  if (!nome) return { erro: 'Preencha o nome.' };
  if (!/^[a-z0-9._@-]{3,40}$/.test(usuario)) return { erro: 'O usuário precisa ter de 3 a 40 letras, números, ponto ou traço, sem espaço nem acento.' };
  const erroEmail = erroDoCampo({ tipo: 'email', obrigatorio: true }, email);
  if (erroEmail) return { erro: erroEmail };
  if (!senhaBoa(dados.senha)) return { erro: SENHA_CURTA };
  if (usuario === config().admin.usuario.toLowerCase()) return { erro: 'Este usuário já existe.' };
  if ((await listarUsuarios()).length >= MAXIMO) return { erro: `O painel aceita até ${MAXIMO} usuários.` };
  const [novo] = await sql('insert into usuarios (nome, usuario, email, admin, senha_hash) values ($1, $2, $3, $4, $5) on conflict do nothing returning usuario', [nome, usuario, email, dados.admin === true, await guardarSenha(dados.senha)]);
  return novo || { erro: 'Já existe um acesso com este usuário ou e-mail.' };
}

/** Troca a senha, encerra as sessões abertas da pessoa e invalida os links de senha nova. */
export async function trocarSenha(id, senha) {
  if (!senhaBoa(senha)) return { erro: SENHA_CURTA };
  const [u] = await sql('update usuarios set senha_hash = $2 where id = $1 returning usuario', [id, await guardarSenha(senha)]);
  if (u) { await sql('delete from sessoes where usuario_id = $1', [id]); await sql('delete from redefinicoes where usuario_id = $1', [id]); }
  return u || {};
}

/** As sessões abertas saem junto (on delete cascade). */
export const removerUsuario = async (id) => (await sql('delete from usuarios where id = $1 returning usuario', [id]))[0] || {};

// ---------- Esqueci minha senha ----------
/** Manda o link para o e-mail do acesso, se ele existir. Quem chama não conta para a tela se achou ou não. */
export async function pedirSenhaNova(quem) {
  const [u] = await sql('select id, nome, usuario, email from usuarios where email is not null and (usuario = $1 or email = $1) order by usuario = $1 desc limit 1', [quem]);
  if (!u) return;
  const token = novoToken();
  await sql('delete from redefinicoes where expira_em < now()');
  await sql("insert into redefinicoes (token_hash, usuario_id, expira_em) values ($1, $2, now() + interval '1 hour')", [hash(token), u.id]);
  // Depois do #: o navegador não manda essa parte ao servidor, então o token não fica em log.
  await enviarNovaSenha(u, `${config().siteUrl}/doutor#senha=${token}`);
}

export async function usarLink(token, senha) {
  if (!senhaBoa(senha)) return { erro: SENHA_CURTA }; // antes de gastar o link
  const [l] = await sql('delete from redefinicoes where token_hash = $1 and expira_em > now() returning usuario_id', [hash(String(token || ''))]);
  return l ? trocarSenha(l.usuario_id, senha) : { erro: 'Este link já foi usado ou venceu. Peça outro em "Esqueci minha senha".' };
}
