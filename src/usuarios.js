// Pessoas que o doutor deixa entrar no painel, como a secretária. O login do próprio doutor fica nas variáveis da Vercel.
import { sql } from './banco.js';
import { config } from './config.js';
import { cpfValido, soDigitos } from '../public/cpf.js';
import { erroDoCampo } from '../public/formularios.js';
import { enviarNovaSenha } from './email.js';
import { guardarSenha, hash, novoToken } from './seguranca.js';

const MAXIMO = 20;
const SENHA_CURTA = 'A senha precisa ter 12 caracteres ou mais.';
const REPETIDO = 'Já existe um acesso com este e-mail ou CPF.';
const senhaBoa = (s) => typeof s === 'string' && s.trim().length >= 12 && s.length <= 200;

export const listarUsuarios = () => sql('select id, nome, usuario, email, cpf, admin from usuarios order by nome, id');

/** Quem entra com este login: o e-mail ou, para acessos antigos, o usuário criado antes de o login ser por e-mail. */
export const usuarioDoLogin = async (login) => (await sql('select * from usuarios where email = $1 or usuario = $1 order by email = $1 desc nulls last limit 1', [login]))[0];

/** Confere os dados do cadastro; `id` é de quem está sendo editado, para não se comparar com a própria pessoa. */
async function conferir(dados, id = null) {
  const nome = String(dados.nome || '').trim().slice(0, 80);
  const email = String(dados.email || '').trim().toLowerCase();
  const cpf = soDigitos(dados.cpf);
  if (!nome) return { erro: 'Preencha o nome.' };
  if (!cpf) return { erro: 'Preencha o CPF.' };
  if (!cpfValido(dados.cpf)) return { erro: 'Confira o CPF. Exemplo: 000.000.000-00' };
  if (!email) return { erro: 'Preencha o e-mail.' };
  const erroEmail = erroDoCampo({ tipo: 'email', obrigatorio: true }, email);
  if (erroEmail) return { erro: erroEmail };
  const outros = await sql('select cpf from usuarios where (email = $1 or usuario = $1 or cpf = $2) and id is distinct from $3::uuid', [email, cpf, id]);
  if (outros.some((o) => o.cpf === cpf)) return { erro: 'Já existe um acesso com este CPF.' };
  if (outros.length || email === config().admin.usuario.toLowerCase()) return { erro: 'Já existe um acesso com este e-mail.' };
  return { nome, email, cpf, admin: dados.admin === true };
}

export async function criarUsuario(dados) {
  const u = await conferir(dados);
  if (u.erro) return u;
  if (!senhaBoa(dados.senha)) return { erro: SENHA_CURTA };
  if ((await listarUsuarios()).length >= MAXIMO) return { erro: `O painel aceita até ${MAXIMO} usuários.` };
  const [novo] = await sql('insert into usuarios (nome, usuario, email, cpf, admin, senha_hash) values ($1, $2, $2, $3, $4, $5) on conflict do nothing returning usuario', [u.nome, u.email, u.cpf, u.admin, await guardarSenha(dados.senha)]);
  return novo || { erro: REPETIDO };
}

/** Edita o cadastro. O usuário antigo, de quem tinha um, continua valendo para entrar. */
export async function editarUsuario(id, dados) {
  const [antes] = await sql('select email from usuarios where id = $1', [id]);
  if (!antes) return {};
  const u = await conferir(dados, id);
  if (u.erro) return u;
  try {
    const [depois] = await sql('update usuarios set nome = $2, usuario = case when usuario = email then $3 else usuario end, email = $3, cpf = $4, admin = $5 where id = $1 returning usuario', [id, u.nome, u.email, u.cpf, u.admin]);
    if (!depois) return {};
    await sql('update sessoes set usuario = $2 where usuario_id = $1', [id, depois.usuario]);
    if (antes.email !== u.email) await sql('delete from redefinicoes where usuario_id = $1', [id]); // link mandado ao e-mail antigo
    return depois;
  } catch (e) {
    if (e.code === '23505') return { erro: REPETIDO }; // duas edições ao mesmo tempo
    throw e;
  }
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
  const [u] = await sql('select id, nome, usuario, email from usuarios where email is not null and (email = $1 or usuario = $1) order by email = $1 desc limit 1', [quem]);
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
