// O que um visitante faz, em k6. Roda contra um servidor de teste: nunca contra a produção (grava cadastros).
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { SENHA, cadastro, triagem } from '../test/massa.js';

export const BASE = __ENV.BASE_URL || 'http://localhost:3100';
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE) && __ENV.PERMITIR_EXTERNO !== 'sim') throw new Error('Teste de carga grava dados: use só o servidor local.');

const JSON_ = { 'Content-Type': 'application/json' };
// O tipo separa os limites de tempo no relatório: página, gravação e consulta do doutor.
const com = (tipo, headers = JSON_) => ({ headers, tags: { tipo } });

export function visitante() {
  group('conhecer o site', () => {
    check(http.get(`${BASE}/`, com('pagina', {})), { 'página 200': (r) => r.status === 200 });
    http.get(`${BASE}/formularios.js`, com('pagina', {}));
  });
  sleep(0.5);
  group('cadastrar', () => {
    const c = http.post(`${BASE}/api/cadastro`, JSON.stringify({ respostas: cadastro({ nome: `Carga ${__VU} ${__ITER}` }) }), com('gravacao'));
    if (!check(c, { 'cadastro 201': (r) => r.status === 201 })) return;
    sleep(0.5);
    const t = http.put(`${BASE}/api/triagem`, JSON.stringify({ respostas: triagem() }), com('gravacao', { ...JSON_, 'x-cadastro': c.json('token') }));
    check(t, { 'triagem 200': (r) => r.status === 200 });
  });
}

/** O doutor entra uma vez e depois pesquisa e abre pacientes. */
export function doutor() {
  if (__ITER === 0) check(http.post(`${BASE}/api/doutor/entrar`, JSON.stringify({ usuario: 'doutor', senha: SENHA }), com('consulta')), { 'login 200': (r) => r.status === 200 });
  const l = http.get(`${BASE}/api/doutor/pacientes?busca=carga`, com('consulta'));
  check(l, { 'lista 200': (r) => r.status === 200 });
  const p = l.json('pacientes.0.id');
  if (p) check(http.get(`${BASE}/api/doutor/pacientes/${p}`, { ...com('consulta'), tags: { tipo: 'consulta', name: 'abrir paciente' } }), { 'paciente 200': (r) => r.status === 200 });
  sleep(1);
}

/** Guarda os números para o relatório e o e-mail do CI. */
export const resumir = (nome) => (d) => {
  const m = d.metrics;
  const ms = (k, v) => Math.round(m[k]?.values?.[v] ?? 0);
  const limites = Object.entries(m).flatMap(([k, x]) => Object.entries(x.thresholds || {}).filter(([, t]) => !t.ok).map(([t]) => `${k}: ${t}`));
  const r = {
    nome, ok: limites.length === 0, limites,
    requisicoes: m.http_reqs?.values.count ?? 0, porSegundo: Math.round(m.http_reqs?.values.rate ?? 0), usuarios: m.vus_max?.values.max ?? 0,
    p95: ms('http_req_duration', 'p(95)'), pagina: ms('http_req_duration{tipo:pagina}', 'p(95)'), gravacao: ms('http_req_duration{tipo:gravacao}', 'p(95)'), consulta: ms('http_req_duration{tipo:consulta}', 'p(95)'),
    falhas: Number(((m.http_req_failed?.values.rate ?? 0) * 100).toFixed(2)),
  };
  return { [`resultado-${nome}.json`]: JSON.stringify(r, null, 2), stdout: `${JSON.stringify(r, null, 2)}\n` };
};
