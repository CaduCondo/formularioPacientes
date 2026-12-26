// Servidor local: npm start -> http://localhost:3000. Sem DATABASE_URL usa um Postgres embutido (PGlite) em .dados/.
import http from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { usarBanco } from './banco.js';
import { responder } from './http.js';

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const publico = path.join(raiz, 'public');
if (existsSync(path.join(raiz, '.env'))) process.loadEnvFile(path.join(raiz, '.env'));
const PORTA = Number(process.env.PORT) || 3000;
process.env.SITE_URL ||= `http://localhost:${PORTA}`;

if (!process.env.DATABASE_URL) {
  const { PGlite } = await import('@electric-sql/pglite');
  const pasta = process.env.PGLITE || path.join(raiz, '.dados');
  if (pasta !== 'memoria') mkdirSync(pasta, { recursive: true });
  usarBanco(pasta === 'memoria' ? new PGlite() : new PGlite(pasta));
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
// Os mesmos cabeçalhos de segurança da produção, para um erro de CSP aparecer já nos testes.
const regras = JSON.parse(readFileSync(path.join(raiz, 'vercel.json'), 'utf8')).headers.map((h) => ({ re: new RegExp(`^${h.source}$`), pares: h.headers.map((x) => [x.key, x.value]) }));

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    for (const r of regras) if (r.re.test(url.pathname)) for (const [k, v] of r.pares) res.setHeader(k, v);
    if (url.pathname.startsWith('/api/')) return await responder(req, res, url.pathname, url.searchParams);
    let arquivo = path.normalize(path.join(publico, decodeURIComponent(url.pathname)));
    if (arquivo !== publico && !arquivo.startsWith(publico + path.sep)) return res.writeHead(404).end();
    if (url.pathname === '/') arquivo = path.join(publico, 'index.html');
    else if (!path.extname(arquivo)) arquivo += '.html';
    const dados = await readFile(arquivo);
    res.writeHead(200, { 'content-type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' }).end(dados);
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Página não encontrada');
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(PORTA, () => console.log(`Site no ar em http://localhost:${PORTA}`));
