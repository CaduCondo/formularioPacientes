// Fim do CI: junta os resultados, escreve o resumo da execução, abre uma issue por falha (sem repetir),
// fecha as que voltaram a passar na main e manda o e-mail, dando certo ou errado.
// Segredos do repositório: RESEND_API_KEY e EMAIL_PARA (ver docs/CONFIGURAR.md). Sem eles, só não manda o e-mail.
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const desfazerXml = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(lt|gt|quot|apos|amp);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[e]);
const limpar = (t) => String(t || '').replace(/\u001b\[[0-9;]*m/g, '').trim().slice(0, 1500);

/** Testes unitários (JUnit do node --test). */
export function lerUnitarios(xml) {
  const lista = [];
  for (const m of xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const nome = desfazerXml(m[1].match(/\bname="([^"]*)"/)?.[1] || 'sem nome');
    const falha = m[3]?.match(/<failure\b([^>]*)>/);
    lista.push({ tipo: 'unitário', nome, ok: !falha, erro: falha ? limpar(desfazerXml(falha[1].match(/message="([^"]*)"/)?.[1] || '')) : '' });
  }
  return lista;
}

/** Testes funcionais (JSON do Playwright). */
export function lerBdd(json) {
  const lista = [];
  const visitar = (s, caminho) => {
    for (const spec of s.specs || []) {
      const rs = (spec.tests || []).flatMap((t) => t.results || []);
      lista.push({
        tipo: `funcional ${spec.tests?.[0]?.projectName || ''}`.trim(), nome: [...caminho, spec.title].join(' › '), ok: !!spec.ok && rs.length > 0,
        ms: rs.reduce((a, r) => a + (r.duration || 0), 0), erro: limpar(rs.map((r) => r.error?.message).find(Boolean)),
      });
    }
    for (const f of s.suites || []) visitar(f, /\.(js|ts)$/.test(f.title) ? caminho : [...caminho, f.title]);
  };
  for (const s of json?.suites || []) visitar(s, []);
  return lista;
}

/** Resultado do k6 vira um teste como os outros. */
export const lerCarga = (r) => ({ tipo: r.nome, nome: `Limites de ${r.nome}`, ok: r.ok, erro: r.ok ? '' : `Fora do limite:\n${r.limites.join('\n')}`, numeros: r });

/** Etapa que não deixou resultado (quebrou antes de terminar) também é falha. */
export function juntar(resultados, etapas) {
  const testes = [...resultados];
  for (const [nome, resultado] of Object.entries(etapas)) {
    if (resultado === 'success' || resultado === 'skipped') continue;
    if (!testes.some((t) => !t.ok)) testes.push({ tipo: 'etapa', nome: `Etapa "${nome}" não terminou`, ok: false, erro: `Resultado da etapa: ${resultado}. Veja o log da execução.` });
  }
  return testes;
}

export const tituloIssue = (f) => `[CI] ${f.tipo}: ${f.nome}`.slice(0, 200);

export function corpoIssue(f, x) {
  return `Este teste falhou no CI.\n\n- **Tipo:** ${f.tipo}\n- **Teste:** ${f.nome}\n- **Branch:** \`${x.branch}\`\n- **Commit:** ${x.sha}\n- **Execução:** ${x.url}\n\n## Erro\n\`\`\`\n${(f.erro || 'Sem mensagem.').replace(/```/g, "'''")}\n\`\`\`\n\n## Como repetir\n\`npm test\` (unitários), \`npm run bdd\` (funcionais) ou \`npm run carga:performance\` (k6).\nFotos e relatório ficam nos artefatos da execução.`;
}

export function montarEmail(testes, x) {
  const falhas = testes.filter((t) => !t.ok);
  const ok = falhas.length === 0;
  const cor = ok ? '#146c43' : '#b3261e';
  const F = "font-family:'Segoe UI',Helvetica,Arial,sans-serif";
  const cel = `padding:9px 12px;border-top:1px solid #e3e8ef;${F};font-size:14px;color:#1d2742`;
  const tabela = (cab, linhas) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr>${cab.map((c) => `<td style="${F};font-size:13px;color:#55607a;padding:6px 12px">${c}</td>`).join('')}</tr>${linhas.map((l) => `<tr>${l.map((c) => `<td style="${cel}">${c}</td>`).join('')}</tr>`).join('')}</table>`;
  const tipos = [...new Set(testes.map((t) => t.tipo))].map((t) => { const g = testes.filter((y) => y.tipo === t); const p = g.filter((y) => y.ok).length; return [esc(t), `${p} de ${g.length}`, p === g.length ? 'Passou' : '<b style="color:#b3261e">Falhou</b>']; });
  const cargas = testes.filter((t) => t.numeros).map(({ numeros: n }) => [esc(n.nome), n.usuarios, n.requisicoes, `${n.porSegundo}/s`, `${n.p95} ms`, `${n.falhas}%`]);
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f3f5f9;padding:24px 12px"><table role="presentation" align="center" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#fff;border-radius:12px">
<tr><td style="background:${cor};border-radius:12px 12px 0 0;padding:24px 28px;${F};color:#fff"><div style="font-size:22px;font-weight:700">${ok ? 'Todos os testes passaram' : `${falhas.length} ${falhas.length === 1 ? 'teste falhou' : 'testes falharam'}`}</div><div style="font-size:14px;padding-top:6px">${esc(x.titulo)}, ${esc(x.branch)}, commit ${esc(String(x.sha).slice(0, 7))}</div></td></tr>
<tr><td style="padding:8px 28px 28px">${tabela(['Tipo', 'Passaram', 'Resultado'], tipos)}
${cargas.length ? tabela(['Teste', 'Usuários', 'Pedidos', 'Vazão', '95% até', 'Erros'], cargas) : ''}
${falhas.length ? tabela(['O que falhou', 'Issue'], falhas.map((f) => [`<b>${esc(f.nome)}</b><br>${esc((f.erro || '').split('\n')[0].slice(0, 200))}`, f.issue ? `<a href="${esc(f.issue.url)}">#${f.issue.numero}</a>` : ''])) : ''}
<p style="padding-top:20px;${F}"><a href="${esc(x.url)}" style="background:#951f63;color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-size:14px;font-weight:600">Ver a execução</a></p></td></tr></table></body></html>`;
  return { assunto: `${ok ? '✅' : '❌'} formularioPacientes: ${x.titulo} ${ok ? 'passou' : 'falhou'} (${x.branch})`, html };
}

export function montarResumo(testes) {
  const falhas = testes.filter((t) => !t.ok);
  const linhas = [`## ${falhas.length ? `❌ ${falhas.length} falha(s)` : '✅ Tudo passou'}: ${testes.length} testes`, ''];
  for (const f of falhas) linhas.push(`- **${f.nome}** (${f.tipo})${f.issue ? ` → #${f.issue.numero}` : ''}: ${(f.erro || '').split('\n')[0]}`);
  const n = testes.filter((t) => t.numeros).map((t) => t.numeros);
  if (n.length) linhas.push('', '| Teste | Usuários | Pedidos | Vazão | p95 geral | Página | Gravação | Consulta | Erros |', '|---|---|---|---|---|---|---|---|---|', ...n.map((x) => `| ${x.nome} | ${x.usuarios} | ${x.requisicoes} | ${x.porSegundo}/s | ${x.p95} ms | ${x.pagina} ms | ${x.gravacao} ms | ${x.consulta} ms | ${x.falhas}% |`));
  return linhas.join('\n');
}

// ---------- GitHub e e-mail ----------
async function github(metodo, caminho, corpo) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${caminho}`, {
    method: metodo, body: corpo && JSON.stringify(corpo),
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
  });
  if (!r.ok) throw new Error(`GitHub ${metodo} ${caminho}: ${r.status}`);
  return r.json();
}

async function cuidarDasIssues(testes, x) {
  const abertas = await github('GET', '/issues?labels=ci-automatico&state=open&per_page=100');
  const falhas = testes.filter((t) => !t.ok);
  for (const f of falhas.slice(0, 10)) { // pacote muito quebrado não vira uma enxurrada de issues
    const titulo = tituloIssue(f);
    const i = abertas.find((a) => a.title === titulo) || await github('POST', '/issues', { title: titulo, body: corpoIssue(f, x), labels: ['bug', 'ci-automatico', 'backlog', 'P1'] });
    f.issue = { numero: i.number, url: i.html_url };
  }
  if (x.fecharCorrigidas) {
    const passaram = new Set(testes.filter((t) => t.ok).map(tituloIssue));
    for (const a of abertas) if (passaram.has(a.title)) await github('PATCH', `/issues/${a.number}`, { state: 'closed' });
  }
}

async function enviarEmail(email) {
  const chave = (process.env.RESEND_API_KEY || '').trim();
  const para = (process.env.EMAIL_PARA || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!chave || !para.length) return console.log('::warning::E-mail não enviado: faltam os segredos RESEND_API_KEY e EMAIL_PARA (docs/CONFIGURAR.md).');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: `Bearer ${chave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_DE || 'Formulário Pacientes CI <noreply@duvoenterprise.com.br>', to: para, subject: email.assunto, html: email.html }),
  });
  console.log(r.ok ? 'E-mail enviado.' : `::warning::O Resend recusou o e-mail (status ${r.status}).`);
}

async function principal() {
  const ler = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : null);
  const resultados = [];
  const unit = ler('resultado-unitarios.xml'); if (unit) resultados.push(...lerUnitarios(unit));
  const bdd = ler('resultado-bdd.json'); if (bdd) resultados.push(...lerBdd(JSON.parse(bdd)));
  for (const n of ['performance', 'carga', 'estresse']) { const t = ler(`resultado-${n}.json`); if (t) resultados.push(lerCarga(JSON.parse(t))); }
  // Falha em produção tem issue própria: o CI passando não pode fechá-la.
  if (process.env.PREFIXO) for (const t of resultados) t.tipo = `${process.env.PREFIXO}, ${t.tipo}`;
  const testes = juntar(resultados, JSON.parse(process.env.ETAPAS || '{}'));
  const x = { titulo: process.env.TITULO || 'CI', branch: process.env.BRANCH || '', sha: process.env.SHA || '', url: process.env.RUN_URL || '', fecharCorrigidas: process.env.FECHAR_CORRIGIDAS === 'true' };
  try { await cuidarDasIssues(testes, x); } catch (e) { console.log(`::warning::Issues: ${e.message}`); }
  const resumo = montarResumo(testes);
  console.log(resumo);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${resumo}\n`);
  try { await enviarEmail(montarEmail(testes, x)); } catch (e) { console.log(`::warning::E-mail: ${e.message}`); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
