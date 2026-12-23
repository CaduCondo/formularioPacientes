import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const novoToken = () => randomBytes(32).toString('base64url');
export const hash = (t) => createHash('sha256').update(String(t)).digest('hex');

/** Compara sem revelar, pelo tempo, em que caractere os textos diferem. */
export function iguais(a, b) {
  return timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());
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
