// Liga o Node (Vercel ou servidor local) às regras de src/app.js.
import { tratar, TAMANHO_MAXIMO } from './app.js';

async function lerTexto(req) {
  const partes = [];
  let tamanho = 0;
  for await (const p of req) {
    tamanho += p.length;
    if (tamanho > TAMANHO_MAXIMO) return null;
    partes.push(p);
  }
  return Buffer.concat(partes).toString('utf8');
}

export async function responder(req, res, caminho, query) {
  const texto = await lerTexto(req);
  // Na Vercel, x-real-ip é escrito pela própria plataforma; fora dela o cabeçalho não é confiável.
  const ip = (process.env.VERCEL && req.headers['x-real-ip']) || req.socket?.remoteAddress || 'desconhecido';
  const r = texto === null
    ? { status: 413, corpo: { erro: 'Dados grandes demais.' }, cabecalhos: {} }
    : await tratar({ metodo: req.method, caminho, query, cabecalhos: req.headers, texto, ip });
  res.writeHead(r.status, { 'content-type': 'application/json; charset=utf-8', ...r.cabecalhos });
  res.end(JSON.stringify(r.corpo));
}
