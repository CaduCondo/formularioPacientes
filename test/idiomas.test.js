// Traduções: nada pode faltar, nem ficar desatualizado em relação ao português.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerar } from '../idiomas/gerar.js';
import { TEXTOS } from '../idiomas/formularios.js';
import { ORDEM } from '../idiomas/ordem.js';
import { PAGINAS } from '../idiomas/paginas.js';
import { CADASTRO, FORMAS_PAGAMENTO, FORMULARIOS, TRIAGEM, VALOR_CONSULTORIA, fraseDasFormas, validar } from '../public/formularios.js';
import { IDIOMAS } from '../public/idiomas.js';
import { traducao } from '../src/idiomas.js';
import { cadastro, triagem } from './massa.js';

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), 'utf8');
const semTraducao = (textos) => [...new Set(textos)].filter((x) => !Object.hasOwn(TEXTOS, x));

test('a ordem das tabelas segue a lista de idiomas', () => assert.deepEqual(ORDEM, IDIOMAS.slice(1).map((i) => i.id)));
test('toda pergunta, opção e ajuda dos formulários tem tradução', () => {
  const campos = Object.values(FORMULARIOS).flatMap((f) => [f.titulo, ...f.secoes.flatMap((s) => [s.titulo, ...s.campos.flatMap((c) => [c.rotulo, c.ajuda, ...(c.opcoes || [])])])]);
  assert.deepEqual(semTraducao([...campos, ...FORMAS_PAGAMENTO.map((f) => f.nome), VALOR_CONSULTORIA].filter(Boolean)), []);
});
test('todo texto das telas e todo erro mostrado ao paciente tem tradução', () => {
  const telas = ['public/cadastro.js', 'public/inicio.js', 'public/formularios.js'].flatMap((a) => [...ler(a).matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]));
  const doPaciente = ler('src/app.js').split('// ---------- Paciente ----------')[1].split('async function avisoDoSquare')[0];
  const erros = [doPaciente, ler('src/app.js').split('export async function tratar')[1], ler('public/tela.js')].flatMap((s) => [...s.matchAll(/(?:falha\(\d+, |erro: )'([^']+)'/g)].map((m) => m[1]));
  assert.ok(telas.length > 60 && erros.length > 12);
  assert.deepEqual(semTraducao([...telas, ...erros, 'Cadastro não encontrado. Comece de novo.', 'Dados grandes demais.']).filter((x) => x !== 'Envie os dados em JSON.'), []);
});
test('cada linha tem todos os idiomas e os mesmos espaços para valores', () => {
  const lugares = (x) => (x.match(/\{\w+\}/g) || []).sort().join();
  for (const [pt, linha] of Object.entries({ ...TEXTOS, ...PAGINAS })) {
    assert.equal(linha.length, ORDEM.length, pt);
    for (const x of linha) { assert.ok(x.trim(), pt); assert.equal(lugares(x), lugares(pt), x); }
  }
});
test('opções da mesma pergunta não ficam iguais depois de traduzidas', () => {
  for (const id of ORDEM) for (const c of Object.values(FORMULARIOS).flatMap((f) => f.secoes.flatMap((s) => s.campos))) {
    if (c.opcoes) assert.equal(new Set(c.opcoes.map((o) => traducao(id)(o))).size, c.opcoes.length, `${id}: ${c.rotulo}`);
  }
});
test('páginas e textos gerados estão em dia (se falhar, rode npm run idiomas)', () => {
  for (const [arquivo, conteudo] of Object.entries(gerar())) assert.ok(ler(`public/${arquivo}`) === conteudo, `public/${arquivo} está desatualizado`);
});
test('erro de campo sai no idioma pedido', () => {
  assert.equal(validar(CADASTRO, cadastro({ email: 'x' }), null, traducao('en')).erros.email, 'Check the email. Example: name@example.com');
  assert.equal(validar(TRIAGEM, triagem({ altura: '1' }), null, traducao('zh')).erros.altura, '请输入 40 至 250 之间的数字。');
  assert.equal(validar(CADASTRO, cadastro({ email: 'x' }), null, traducao('inventado')).erros.email, 'Confira o e-mail. Exemplo: nome@exemplo.com');
});
test('frase das formas de pagamento em cada idioma', () => {
  assert.equal(fraseDasFormas(['credito', 'zelle', 'transferencia'], traducao('en'), 'en'), 'credit card, Zelle, or wire transfer');
  assert.equal(fraseDasFormas(['credito', 'zelle'], traducao('es'), 'es'), 'tarjeta de crédito o Zelle');
});
