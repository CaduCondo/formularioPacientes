import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

export const novoToken = () => randomBytes(32).toString('base64url');
export const hash = (t) => createHash('sha256').update(String(t)).digest('hex');

/** Compara sem revelar, pelo tempo, em que caractere os textos diferem. */
export function iguais(a, b) {
  return timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
}

// Senha dos usuários do painel: scrypt com sal, para um vazamento do banco não revelar a senha.
const derivar = (senha, sal) => promisify(scrypt)(String(senha), sal, 32, { N: 16384, r: 8, p: 5 });
export async function guardarSenha(senha) {
  const sal = randomBytes(16);
  return `${sal.toString('base64url')}.${(await derivar(senha, sal)).toString('base64url')}`;
}
const FALSA = `${randomBytes(16).toString('base64url')}.${randomBytes(32).toString('base64url')}`;
/** Sem usuário, confere contra uma senha falsa: o tempo de resposta não conta se o usuário existe. */
export async function senhaConfere(senha, guardada) {
  const [sal, certo] = (guardada || FALSA).split('.').map((x) => Buffer.from(x, 'base64url'));
  return timingSafeEqual(await derivar(senha, sal), certo) && !!guardada;
}

/** Assinatura do Square: HMAC-SHA256 em base64 de (endereço do aviso + corpo exatamente como chegou). */
export const assinaturaSquare = (chave, url, corpo) => createHmac('sha256', chave).update(url + corpo).digest('base64');

export function lerCookie(cabecalho, nome) {
  for (const p of String(cabecalho || '').split(';')) {
    const i = p.indexOf('=');
    if (i > 0 && p.slice(0, i).trim() === nome) return p.slice(i + 1).trim();
  }
  return '';
}

/** Texto sem acento e em minúsculas, para a pesquisa. */
export const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
