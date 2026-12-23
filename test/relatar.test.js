import test from 'node:test';
import assert from 'node:assert/strict';
import { corpoIssue, juntar, lerBdd, lerCarga, lerUnitarios, montarEmail, montarResumo, tituloIssue } from '../tools/ci/relatar.js';

const x = { titulo: 'CI', branch: 'main', sha: 'abcdef123', url: 'https://exemplo/run' };
test('lê o JUnit do node', () => {
  const r = lerUnitarios('<testsuites><testcase name="soma &quot;ok&quot;" time="0"/>\n<testcase name="quebra" time="0"><failure type="x" message="1 !== 2">pilha</failure></testcase></testsuites>');
  assert.deepEqual(r.map((t) => [t.nome, t.ok, t.erro]), [['soma "ok"', true, ''], ['quebra', false, '1 !== 2']]);
});
test('lê o JSON do Playwright e trata teste que não rodou como falha', () => {
  const r = lerBdd({ suites: [{ title: 'a.spec.js', suites: [{ title: 'Login', specs: [{ title: 'entra', ok: true, tests: [{ projectName: 'web', results: [{ duration: 5 }] }] }, { title: 'pulado', ok: true, tests: [{ projectName: 'web', results: [] }] }] }] }] });
  assert.deepEqual(r.map((t) => [t.tipo, t.nome, t.ok]), [['funcional web', 'Login › entra', true], ['funcional web', 'Login › pulado', false]]);
});
test('etapa que quebra sem deixar resultado vira falha', () => {
  assert.equal(juntar([{ ok: true }], { carga: 'failure', funcional: 'success' })[1].ok, false);
  assert.equal(juntar([{ ok: false }], { carga: 'failure' }).length, 1);
  assert.equal(juntar([], { carga: 'skipped' }).length, 0);
});
test('e-mail e resumo mostram sucesso, falha e números de carga', () => {
  const carga = lerCarga({ nome: 'carga', ok: true, limites: [], usuarios: 40, requisicoes: 900, porSegundo: 30, p95: 80, pagina: 10, gravacao: 80, consulta: 60, falhas: 0 });
  assert.match(montarEmail([carga], x).assunto, /^✅.*passou \(main\)$/);
  const ruim = { tipo: 'unitário', nome: '<b>', ok: false, erro: 'x', issue: { numero: 7, url: 'https://exemplo/7' } };
  const { assunto, html } = montarEmail([carga, ruim], x);
  assert.match(assunto, /^❌/); assert.ok(html.includes('&lt;b&gt;') && html.includes('#7') && html.includes('80 ms'));
  assert.match(montarResumo([carga, ruim]), /1 falha/);
  assert.ok(corpoIssue(ruim, x).includes('https://exemplo/run') && tituloIssue(ruim).startsWith('[CI] unitário'));
});
