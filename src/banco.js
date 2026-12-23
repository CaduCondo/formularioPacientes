// Acesso ao Postgres. Em produção usa DATABASE_URL (Neon). No computador, src/servidor.js liga o PGlite.
import pg from 'pg';
import { ESQUEMA } from './esquema.js';

let banco = null;
let pronto = null;

/** Troca o banco (PGlite no desenvolvimento e nos testes). Precisa ter query(sql, params) e exec(sql). */
export function usarBanco(b) { banco = b; pronto = null; }

function abrir() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw Object.assign(new Error('DATABASE_URL não configurada'), { semBanco: true });
  // verify-full: confere o certificado do banco. É o que o pg já faz com "require", dito de forma explícita.
  const pool = new pg.Pool({ connectionString: url.replace(/sslmode=(require|prefer|verify-ca)\b/, 'sslmode=verify-full'), max: Number(process.env.BANCO_CONEXOES || 5), idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', (e) => console.error('conexão ociosa do banco caiu:', e.message));
  return {
    query: (sql, params) => pool.query(sql, params),
    // A trava evita que duas funções criem as tabelas ao mesmo tempo no primeiro acesso.
    async exec(sql) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        await c.query('select pg_advisory_xact_lock(7203201)');
        await c.query(sql);
        await c.query('commit');
      } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    },
  };
}

async function preparar() {
  banco ??= abrir();
  pronto ??= banco.exec(ESQUEMA);
  try { await pronto; } catch (e) { pronto = null; throw e; }
}

/** Executa e devolve as linhas. */
export async function sql(texto, params = []) {
  await preparar();
  return (await banco.query(texto, params)).rows;
}
