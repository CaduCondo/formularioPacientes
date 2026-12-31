// A API inteira contra um Postgres de verdade em memória (PGlite), com Resend e Square de mentira.
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { usarBanco, sql } from '../src/banco.js';
import { tratar } from '../src/app.js';
import { assinaturaSquare } from '../src/seguranca.js';
import { criarFalsos } from './falsos.js';
import { CHAVE_WEBHOOK, SENHA, cadastro, triagem, cpfInventado } from './massa.js';

const falsos = criarFalsos();
let base;
const recebidos = async (url) => (await (await fetch(`${base}/recebidos`)).json()).filter((r) => r.url === url);
const LINKS = '/v2/online-checkout/payment-links';

before(async () => {
  await new Promise((r) => falsos.listen(0, r));
  base = `http://localhost:${falsos.address().port}`;
  usarBanco(new PGlite());
});
after(() => falsos.close());
beforeEach(async () => {
  Object.assign(process.env, { SITE_URL: 'https://site.exemplo', ADMIN_USUARIO: 'doutor', ADMIN_SENHA: SENHA, RESEND_API_KEY: 'r', EMAIL_PARA: 'destino@exemplo.com', RESEND_URL: base, SQUARE_ACCESS_TOKEN: 's', SQUARE_LOCATION_ID: 'L', SQUARE_WEBHOOK_KEY: CHAVE_WEBHOOK, SQUARE_URL: base, LIMITE_CADASTROS: '1000' });
  await sql('delete from pacientes'); await sql('delete from tentativas'); await sql('delete from sessoes');
  await sql('delete from usuarios'); await sql('delete from destinatarios'); await sql('delete from formas_pagamento');
});

function chamar(rota, corpo, cabecalhos = {}, ip = '1.1.1.1') {
  const [metodo, url] = rota.split(' ');
  const u = new URL(url, 'http://x');
  const texto = corpo === undefined ? '' : typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  return tratar({ metodo, caminho: u.pathname, query: u.searchParams, cabecalhos: { ...(texto && { 'content-type': 'application/json' }), ...cabecalhos }, texto, ip });
}
async function novo(respostas = cadastro(), final = { respostas: triagem() }) {
  const { corpo } = await chamar('POST /api/cadastro', { respostas });
  const h = { 'x-cadastro': corpo.token };
  if (final) assert.equal((await chamar('PUT /api/triagem', final, h)).status, 200);
  const [{ id }] = await sql('select id from pacientes order by criado_em desc limit 1');
  return { h, id };
}
async function entrar() {
  const r = await chamar('POST /api/doutor/entrar', { usuario: 'Doutor', senha: SENHA });
  assert.equal(r.status, 200);
  return { cookie: r.cabecalhos['set-cookie'].split(';')[0], cru: r.cabecalhos['set-cookie'] };
}
const avisar = (pedido, extra = {}, chave = CHAVE_WEBHOOK) => {
  const texto = JSON.stringify({ type: 'payment.updated', data: { object: { payment: { id: 'pg', order_id: pedido, status: 'COMPLETED', amount_money: { amount: 32000, currency: 'USD' }, ...extra } } } });
  return chamar('POST /api/square/aviso', texto, { 'x-square-hmacsha256-signature': assinaturaSquare(chave, 'https://site.exemplo/api/square/aviso', texto) });
};

test('jornada: cadastro, triagem, e-mail e situação', async () => {
  const antes = (await recebidos('/emails')).length;
  const { h, id } = await novo();
  assert.deepEqual((await chamar('GET /api/cadastro', undefined, h)).corpo, { finalizado: true, pagamento: 'pendente', pagamentoOnline: true, formas: ['credito', 'debito', 'zelle', 'transferencia'] });
  const emails = (await recebidos('/emails')).slice(antes);
  assert.equal(emails.length, 1);
  assert.deepEqual(emails[0].corpo.to, ['destino@exemplo.com']);
  assert.equal(emails[0].corpo.reply_to, 'joana@exemplo.com');
  assert.ok((await sql('select email_enviado_em from pacientes where id=$1', [id]))[0].email_enviado_em);
});
test('finalizar duas vezes ao mesmo tempo manda um e-mail só', async () => {
  const { h } = await novo(cadastro(), null);
  const antes = (await recebidos('/emails')).length;
  const rs = await Promise.all([1, 2, 3].map(() => chamar('PUT /api/triagem', { pular: true }, h)));
  assert.deepEqual(rs.map((r) => r.status), [200, 200, 200]);
  assert.equal((await recebidos('/emails')).length - antes, 1);
});
test('e-mail fora do ar não perde o cadastro e dá para reenviar', async () => {
  const { id } = await novo(cadastro({ email: 'falha@exemplo.com' }), { pular: true });
  const [p] = await sql('select finalizado_em, email_enviado_em from pacientes where id=$1', [id]);
  assert.ok(p.finalizado_em); assert.equal(p.email_enviado_em, null);
  const s = await entrar();
  assert.equal((await chamar(`POST /api/doutor/pacientes/${id}/email`, undefined, s)).status, 502);
  await sql("update pacientes set email='ok@exemplo.com' where id=$1", [id]);
  assert.equal((await chamar(`POST /api/doutor/pacientes/${id}/email`, undefined, s)).status, 200);
});
test('corrige antes de concluir; depois não', async () => {
  const { h } = await novo(cadastro(), null);
  assert.equal((await chamar('PUT /api/cadastro', { respostas: cadastro({ nome: 'Joana Corrigida' }) }, h)).status, 200);
  assert.equal((await sql('select nome from pacientes'))[0].nome, 'Joana Corrigida');
  await chamar('PUT /api/triagem', { pular: true }, h);
  assert.equal((await chamar('PUT /api/cadastro', { respostas: cadastro() }, h)).status, 409);
});
test('dados inválidos são recusados sem gravar', async () => {
  const r = await chamar('POST /api/cadastro', { respostas: cadastro({ email: 'x' }) });
  assert.equal(r.status, 422); assert.deepEqual(Object.keys(r.corpo.erros), ['email']);
  assert.equal((await chamar('POST /api/cadastro', '{quebrado')).status, 400);
  assert.equal((await chamar('POST /api/cadastro', 'a=1', { 'content-type': 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await sql('select count(*)::int n from pacientes'))[0].n, 0);
});
test('robô que preenche o campo invisível não grava nada', async () => {
  assert.equal((await chamar('POST /api/cadastro', { respostas: cadastro(), site: 'http://spam' })).status, 201);
  assert.equal((await sql('select count(*)::int n from pacientes'))[0].n, 0);
});
test('limite de cadastros por endereço', async () => {
  process.env.LIMITE_CADASTROS = '2';
  const st = [];
  for (let i = 0; i < 3; i++) st.push((await chamar('POST /api/cadastro', { respostas: cadastro() })).status);
  assert.deepEqual(st, [201, 201, 429]);
  assert.equal((await chamar('POST /api/cadastro', { respostas: cadastro() }, {}, '2.2.2.2')).status, 201);
});

test('sem entrar, a área do doutor responde 401 em tudo', async () => {
  const { id } = await novo();
  for (const r of ['GET /api/doutor/eu', 'GET /api/doutor/configuracoes', 'POST /api/doutor/emails', 'DELETE /api/doutor/emails', 'PUT /api/doutor/pagamentos', 'POST /api/doutor/usuarios', `PUT /api/doutor/usuarios/${id}`, `PUT /api/doutor/usuarios/${id}/senha`, `DELETE /api/doutor/usuarios/${id}`, 'GET /api/doutor/pacientes', `GET /api/doutor/pacientes/${id}`, `PUT /api/doutor/pacientes/${id}/pagamento`, `POST /api/doutor/pacientes/${id}/email`]) {
    assert.equal((await chamar(r)).status, 401, r);
    assert.equal((await chamar(r, undefined, { cookie: 'sessao=inventada' })).status, 401, r);
  }
});
test('login: cookie protegido, sair encerra, trocar a senha derruba a sessão', async () => {
  const s = await entrar();
  assert.match(s.cru, /HttpOnly; SameSite=Strict; Max-Age=\d+; Secure/);
  assert.equal((await chamar('GET /api/doutor/eu', undefined, s)).status, 200);
  process.env.ADMIN_SENHA = 'outra-senha-bem-grande';
  assert.equal((await chamar('GET /api/doutor/eu', undefined, s)).status, 401);
  process.env.ADMIN_SENHA = SENHA;
  await chamar('POST /api/doutor/sair', undefined, s);
  assert.equal((await chamar('GET /api/doutor/eu', undefined, s)).status, 401);
});
test('sessão vencida não vale', async () => {
  const s = await entrar();
  await sql("update sessoes set expira_em = now() - interval '1 minute'");
  assert.equal((await chamar('GET /api/doutor/eu', undefined, s)).status, 401);
});
test('cinco senhas erradas bloqueiam, mesmo com a certa depois', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await chamar('POST /api/doutor/entrar', { usuario: 'doutor', senha: 'errada' })).status, 401);
  assert.equal((await chamar('POST /api/doutor/entrar', { usuario: 'doutor', senha: SENHA })).status, 429);
  assert.equal((await chamar('POST /api/doutor/entrar', { usuario: 'doutor', senha: SENHA }, {}, '3.3.3.3')).status, 200);
});
const SECRETARIA = { nome: 'Rita Exemplo', cpf: cpfInventado(1), email: 'Rita@exemplo.com', senha: 'senha-da-rita-teste' };
const entrarComo = async (usuario, senha) => { const r = await chamar('POST /api/doutor/entrar', { usuario, senha }); return { ...r, cookie: r.cabecalhos['set-cookie']?.split(';')[0] }; };
test('secretária: lê os cadastros, mas pagamento, configurações e usuários são só do doutor', async () => {
  const { id } = await novo();
  const s = await entrar();
  const criado = await chamar('POST /api/doutor/usuarios', SECRETARIA, s);
  assert.equal(criado.status, 201);
  assert.deepEqual(Object.keys(criado.corpo.usuarios[0]).sort(), ['admin', 'cpf', 'email', 'id', 'nome', 'usuario']);
  const r = await entrarComo('rita@exemplo.com', SECRETARIA.senha);
  assert.deepEqual([r.status, r.corpo], [200, { usuario: 'rita@exemplo.com', admin: false }]);
  const h = { cookie: r.cookie };
  assert.deepEqual((await chamar('GET /api/doutor/eu', undefined, h)).corpo, { usuario: 'rita@exemplo.com', admin: false });
  assert.equal((await chamar('GET /api/doutor/pacientes', undefined, h)).corpo.total, 1);
  assert.equal((await chamar(`GET /api/doutor/pacientes/${id}`, undefined, h)).status, 200);
  assert.equal((await chamar(`POST /api/doutor/pacientes/${id}/email`, undefined, h)).status, 200);
  assert.ok((await sql("select 1 from acessos where usuario = 'rita@exemplo.com' and paciente_id = $1 and acao = 'abriu'", [id])).length);
  const uid = criado.corpo.usuarios[0].id;
  for (const [rota, corpo] of [['GET /api/doutor/configuracoes'], ['POST /api/doutor/emails', { email: 'x@exemplo.com' }], ['DELETE /api/doutor/emails', { email: 'x@exemplo.com' }], ['PUT /api/doutor/pagamentos', { id: 'zelle', ativa: false }], ['POST /api/doutor/square'],
    [`PUT /api/doutor/pacientes/${id}/pagamento`, { pagamento: 'pago' }], ['POST /api/doutor/usuarios', { ...SECRETARIA, email: 'outra@exemplo.com' }], [`PUT /api/doutor/usuarios/${uid}`, { ...SECRETARIA, admin: true }], [`PUT /api/doutor/usuarios/${uid}/senha`, { senha: 'outra-senha-grande' }], [`DELETE /api/doutor/usuarios/${uid}`]]) {
    assert.equal((await chamar(rota, corpo, h)).status, 403, rota);
  }
});
test('trocar a senha ou remover o usuário encerra o acesso na hora', async () => {
  const s = await entrar();
  const uid = (await chamar('POST /api/doutor/usuarios', SECRETARIA, s)).corpo.usuarios[0].id;
  const vale = async (cookie) => (await chamar('GET /api/doutor/eu', undefined, { cookie })).status;
  const antes = await entrarComo('rita@exemplo.com', SECRETARIA.senha);
  assert.equal((await chamar(`PUT /api/doutor/usuarios/${uid}/senha`, { senha: 'curta' }, s)).status, 422);
  assert.equal(await vale(antes.cookie), 200);
  assert.equal((await chamar(`PUT /api/doutor/usuarios/${uid}/senha`, { senha: 'senha-nova-da-rita' }, s)).status, 200);
  assert.equal(await vale(antes.cookie), 401);
  assert.equal((await entrarComo('rita@exemplo.com', SECRETARIA.senha)).status, 401);
  const depois = await entrarComo('rita@exemplo.com', 'senha-nova-da-rita');
  assert.equal(await vale(depois.cookie), 200);
  assert.equal((await chamar(`DELETE /api/doutor/usuarios/${uid}`, undefined, s)).status, 200);
  assert.equal(await vale(depois.cookie), 401);
  assert.equal((await entrarComo('rita@exemplo.com', 'senha-nova-da-rita')).status, 401);
  assert.equal((await chamar(`DELETE /api/doutor/usuarios/${uid}`, undefined, s)).status, 404);
  assert.equal((await chamar('GET /api/doutor/eu', undefined, s)).status, 200);
});
test('administrador criado no painel faz tudo; deixa de fazer quando é removido', async () => {
  const { id } = await novo();
  const s = await entrar();
  const uid = (await chamar('POST /api/doutor/usuarios', { ...SECRETARIA, admin: true }, s)).corpo.usuarios[0].id;
  const h = { cookie: (await entrarComo('rita@exemplo.com', SECRETARIA.senha)).cookie };
  assert.equal((await chamar('GET /api/doutor/configuracoes', undefined, h)).status, 200);
  assert.equal((await chamar(`PUT /api/doutor/pacientes/${id}/pagamento`, { pagamento: 'pago' }, h)).corpo.pago_via, 'Marcado por Rita Exemplo');
  await chamar(`DELETE /api/doutor/usuarios/${uid}`, undefined, s);
  assert.equal((await chamar('GET /api/doutor/configuracoes', undefined, h)).status, 401);
  assert.equal((await chamar('POST /api/doutor/usuarios', { ...SECRETARIA, admin: 'sim' }, s)).corpo.usuarios[0].admin, false);
});
const linkDaSenha = async () => (await recebidos('/emails')).at(-1).corpo.text.match(/\/doutor#senha=([\w-]+)/)?.[1];
test('esqueci minha senha: link por e-mail, uma vez só, e encerra a sessão antiga', async () => {
  await chamar('POST /api/doutor/usuarios', SECRETARIA, await entrar());
  const antiga = await entrarComo('rita@exemplo.com', SECRETARIA.senha);
  assert.deepEqual((await chamar('POST /api/doutor/esqueci', { quem: ' RITA@exemplo.com ' })).corpo, { ok: true });
  assert.deepEqual((await recebidos('/emails')).at(-1).corpo.to, ['rita@exemplo.com']);
  const token = await linkDaSenha();
  assert.equal((await sql('select token_hash from redefinicoes'))[0].token_hash.includes(token), false);
  const trocar = async (t, senha) => (await chamar('POST /api/doutor/senha', { token: t, senha })).status;
  assert.equal(await trocar(token, 'curta'), 422);
  assert.equal(await trocar('inventado', 'senha-nova-da-rita'), 422);
  assert.equal(await trocar(token, 'senha-nova-da-rita'), 200);
  assert.equal(await trocar(token, 'mais-uma-senha-nova'), 422);
  assert.equal((await chamar('GET /api/doutor/eu', undefined, { cookie: antiga.cookie })).status, 401);
  assert.equal((await entrarComo('rita@exemplo.com', SECRETARIA.senha)).status, 401);
  assert.equal((await entrarComo('rita@exemplo.com', 'senha-nova-da-rita')).status, 200);
});
test('esqueci minha senha: não revela quem existe, vence em 1 hora e tem limite', async () => {
  await chamar('POST /api/doutor/usuarios', SECRETARIA, await entrar());
  const antes = (await recebidos('/emails')).length;
  for (const quem of ['ninguem', 'doutor']) assert.deepEqual((await chamar('POST /api/doutor/esqueci', { quem })).corpo, { ok: true });
  assert.equal((await recebidos('/emails')).length, antes);
  const st = [];
  for (let i = 0; i < 4; i++) st.push((await chamar('POST /api/doutor/esqueci', { quem: 'rita@exemplo.com' })).status);
  assert.deepEqual(st, [200, 200, 200, 429]);
  await sql("update redefinicoes set expira_em = now() - interval '1 minute'");
  assert.equal((await chamar('POST /api/doutor/senha', { token: await linkDaSenha(), senha: 'senha-nova-da-rita' })).status, 422);
});
test('usuário inválido ou repetido é recusado e a senha não fica legível no banco', async () => {
  const s = await entrar();
  const criar = async (mais) => (await chamar('POST /api/doutor/usuarios', { ...SECRETARIA, ...mais }, s)).status;
  for (const mais of [{ nome: ' ' }, { cpf: '' }, { cpf: '111.111.111-11' }, { cpf: '123.456.789-00' }, { cpf: `x${cpfInventado(2)}` }, { senha: 'curta' }, { senha: ' '.repeat(12) }, { senha: 123456789012 }, { email: '' }, { email: 'x' }]) assert.equal(await criar(mais), 422, JSON.stringify(mais));
  assert.equal(await criar({}), 201);
  assert.equal(await criar({ email: 'outro@exemplo.com' }), 422); // CPF repetido
  assert.equal(await criar({ cpf: cpfInventado(2) }), 422); // e-mail repetido
  assert.equal((await sql('select senha_hash from usuarios'))[0].senha_hash.includes(SECRETARIA.senha), false);
});
test('editar: muda os dados e o login, recusa repetido e invalida o link antigo', async () => {
  const s = await entrar();
  const uid = (await chamar('POST /api/doutor/usuarios', SECRETARIA, s)).corpo.usuarios[0].id;
  await chamar('POST /api/doutor/usuarios', { ...SECRETARIA, nome: 'Outra Exemplo', cpf: cpfInventado(2), email: 'outra@exemplo.com' }, s);
  const h = { cookie: (await entrarComo('rita@exemplo.com', SECRETARIA.senha)).cookie };
  const editar = (mais, quem = s, id = uid) => chamar(`PUT /api/doutor/usuarios/${id}`, { ...SECRETARIA, ...mais }, quem);
  for (const mais of [{ nome: '' }, { cpf: '1' }, { cpf: cpfInventado(2) }, { email: 'x' }, { email: 'OUTRA@exemplo.com' }]) assert.equal((await editar(mais)).status, 422, JSON.stringify(mais));
  assert.equal((await editar({}, s, '00000000-0000-4000-8000-000000000000')).status, 404);
  await chamar('POST /api/doutor/esqueci', { quem: 'rita@exemplo.com' });
  const token = await linkDaSenha();
  const r = await editar({ nome: 'Rita Nova', email: 'nova@exemplo.com', cpf: cpfInventado(3), admin: true });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpo.usuarios.find((u) => u.id === uid), { id: uid, nome: 'Rita Nova', usuario: 'nova@exemplo.com', email: 'nova@exemplo.com', cpf: cpfInventado(3), admin: true });
  assert.equal((await chamar('POST /api/doutor/senha', { token, senha: 'senha-nova-da-rita' })).status, 422);
  assert.equal((await entrarComo('rita@exemplo.com', SECRETARIA.senha)).status, 401);
  assert.equal((await entrarComo('nova@exemplo.com', SECRETARIA.senha)).status, 200);
  assert.deepEqual((await chamar('GET /api/doutor/eu', undefined, h)).corpo, { usuario: 'nova@exemplo.com', admin: true });
  // O próprio acesso não se exclui nem deixa de ser administrador.
  assert.equal((await editar({ email: 'nova@exemplo.com', cpf: cpfInventado(3) }, h)).status, 409);
  assert.equal((await chamar(`DELETE /api/doutor/usuarios/${uid}`, undefined, h)).status, 409);
  assert.equal((await sql('select 1 from acessos where acao like $1', [`%${cpfInventado(3)}%`])).length, 0);
});
test('quem foi criado antes, com nome de usuário, continua entrando e pode ser completado', async () => {
  const s = await entrar();
  await chamar('POST /api/doutor/usuarios', SECRETARIA, s);
  const [{ id }] = await sql("update usuarios set usuario = 'rita', email = null, cpf = null returning id");
  assert.equal((await entrarComo('rita', SECRETARIA.senha)).status, 200);
  assert.equal((await chamar(`PUT /api/doutor/usuarios/${id}`, SECRETARIA, s)).status, 200);
  for (const login of ['rita', 'rita@exemplo.com']) assert.equal((await entrarComo(login, SECRETARIA.senha)).status, 200, login);
});
test('o e-mail do acesso principal não pode ser usado por outra pessoa', async () => {
  const antes = process.env.ADMIN_USUARIO;
  process.env.ADMIN_USUARIO = 'Principal@exemplo.com';
  try {
    const { cookie } = await entrarComo('principal@exemplo.com', SENHA);
    assert.equal((await chamar('POST /api/doutor/usuarios', { ...SECRETARIA, email: 'principal@exemplo.com' }, { cookie })).status, 422);
  } finally { process.env.ADMIN_USUARIO = antes; }
});
test('sem senha configurada, ou com senha curta, ninguém entra', async () => {
  for (const senha of ['', 'curta']) {
    process.env.ADMIN_SENHA = senha;
    assert.equal((await chamar('POST /api/doutor/entrar', { usuario: 'doutor', senha })).status, 503);
  }
});

test('pesquisa por nome sem acento, e-mail e telefone; curingas são texto', async () => {
  await novo(cadastro({ nome: 'José Conceição', email: 'jose@exemplo.com', telefone: '+1 (305) 555-0100' }), { pular: true });
  await novo();
  const s = await entrar();
  const achar = async (q) => (await chamar(`GET /api/doutor/pacientes?busca=${encodeURIComponent(q)}`, undefined, s)).corpo.pacientes.map((p) => p.nome);
  assert.deepEqual(await achar('conceicao jose'), ['José Conceição']);
  assert.deepEqual(await achar('jose@'), ['José Conceição']);
  assert.deepEqual(await achar('(305) 555'), ['José Conceição']);
  assert.equal((await achar('')).length, 2);
  assert.deepEqual(await achar('%'), []); assert.deepEqual(await achar("'; drop table pacientes"), []);
});
test('lista em páginas de 20', async () => {
  for (let i = 0; i < 21; i++) await chamar('POST /api/cadastro', { respostas: cadastro() });
  const s = await entrar();
  const { corpo } = await chamar('GET /api/doutor/pacientes?pagina=2', undefined, s);
  assert.deepEqual([corpo.total, corpo.paginas, corpo.pacientes.length], [21, 2, 1]);
});
test('ordena por qualquer coluna, nos dois sentidos, com vazio no fim', async () => {
  const c = await novo(cadastro({ nome: 'Carla', email: 'c@exemplo.com', telefone: '+55 11 90000-0001', trial: ['Parkinson'] }), { pular: true });
  await novo(cadastro({ nome: 'Álvaro', email: 'B@exemplo.com', telefone: '+1 (305) 555-0100', trial: ['Epilepsia', 'Outro'], trial_outro: 'Distonia' }), null);
  await novo(cadastro({ nome: 'bruno', email: 'a@exemplo.com', telefone: '+55 11 90000-0000', trial: ['Epilepsia'] }), { pular: true });
  const s = await entrar();
  await chamar(`PUT /api/doutor/pacientes/${c.id}/pagamento`, { pagamento: 'pago' }, s);
  const nomes = async (q) => (await chamar(`GET /api/doutor/pacientes?${q}`, undefined, s)).corpo.pacientes.map((p) => p.nome[0]).join('');
  for (const [ordem, crescente, decrescente] of [['nome', 'ÁbC', 'CbÁ'], ['email', 'bÁC', 'CÁb'], ['telefone', 'ÁbC', 'CbÁ'], ['trial', 'bÁC', 'CÁb'], ['condicao', 'ÁbC', 'ÁbC'], ['situacao', 'ÁbC', 'CbÁ'], ['inclusao', 'CÁb', 'bÁC']]) {
    assert.equal(await nomes(`ordem=${ordem}`), crescente, ordem);
    assert.equal(await nomes(`ordem=${ordem}&sentido=desc`), decrescente, `${ordem} desc`);
  }
  for (const q of ['', 'sentido=asc', 'ordem=constructor', `ordem=${encodeURIComponent('nome; drop table pacientes')}`]) assert.equal(await nomes(q), 'bÁC', q);
});
test('a ordem vale para todas as páginas, não só para a aberta', async () => {
  for (let i = 21; i > 0; i--) await chamar('POST /api/cadastro', { respostas: cadastro({ nome: `Paciente ${String.fromCharCode(64 + i)}` }) });
  const s = await entrar();
  const pagina = async (n) => (await chamar(`GET /api/doutor/pacientes?ordem=nome&pagina=${n}`, undefined, s)).corpo.pacientes.map((p) => p.nome.at(-1)).join('');
  assert.deepEqual([await pagina(1), await pagina(2)], ['ABCDEFGHIJKLMNOPQRST', 'U']);
});
test('abrir o paciente mostra tudo, registra o acesso e não expõe segredos', async () => {
  const { id } = await novo();
  const s = await entrar();
  const { corpo } = await chamar(`GET /api/doutor/pacientes/${id}`, undefined, s);
  assert.equal(corpo.triagem.lesao_causa, 'Queda de bicicleta');
  assert.equal('token_hash' in corpo, false);
  assert.equal((await sql('select acao from acessos where paciente_id=$1', [id]))[0].acao, 'abriu');
  assert.equal((await chamar('GET /api/doutor/pacientes/nao-e-id', undefined, s)).status, 404);
});

test('pagamento: um link por paciente e aviso do Square muda para pago', async () => {
  const { h, id } = await novo();
  const antes = (await recebidos(LINKS)).length;
  const { corpo } = await chamar('POST /api/pagamento', undefined, h);
  assert.equal((await chamar('POST /api/pagamento', undefined, h)).corpo.url, corpo.url);
  const pedidos = (await recebidos(LINKS)).slice(antes);
  assert.equal(pedidos.length, 1);
  assert.deepEqual(pedidos[0].corpo.quick_pay.price_money, { amount: 32000, currency: 'USD' });
  assert.equal(JSON.stringify(pedidos[0].corpo).includes('bicicleta'), false);
  assert.equal((await avisar(`pedido-${id}`)).status, 200);
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamento, 'pago');
  assert.equal((await chamar('POST /api/pagamento', undefined, h)).status, 409);
});
test('aviso falso, incompleto ou de outro pedido não muda nada', async () => {
  const { h, id } = await novo();
  await chamar('POST /api/pagamento', undefined, h);
  assert.equal((await avisar(`pedido-${id}`, {}, 'chave-errada')).status, 403);
  assert.equal((await avisar(`pedido-${id}`, { status: 'FAILED' })).status, 200);
  assert.equal((await avisar('pedido-de-outro')).status, 200);
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamento, 'pendente');
  process.env.SQUARE_WEBHOOK_KEY = '';
  assert.equal((await avisar(`pedido-${id}`, {}, 'x')).status, 403);
});
test('doutor marca como pago e desfaz; aviso repetido não refaz', async () => {
  const { h, id } = await novo();
  await chamar('POST /api/pagamento', undefined, h);
  await avisar(`pedido-${id}`);
  const s = await entrar();
  const marcar = (pagamento) => chamar(`PUT /api/doutor/pacientes/${id}/pagamento`, { pagamento }, s);
  assert.equal((await marcar('pendente')).corpo.pagamento, 'pendente');
  await avisar(`pedido-${id}`);
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamento, 'pendente');
  assert.equal((await marcar('pago')).corpo.pago_via, 'Marcado pelo doutor');
  assert.equal((await marcar('talvez')).status, 422);
});
test('painel: situação e teste das chaves do Square, sem mostrar o valor', async () => {
  const s = await entrar();
  const square = async () => (await chamar('GET /api/doutor/configuracoes', undefined, s)).corpo.square;
  await sql("delete from acessos where usuario = 'Square'");
  process.env.SQUARE_ACCESS_TOKEN = 'chave-secreta';
  const q = await square();
  assert.deepEqual(q, { SQUARE_ACCESS_TOKEN: true, SQUARE_LOCATION_ID: true, SQUARE_WEBHOOK_KEY: true, teste: false, endereco: 'https://site.exemplo/api/square/aviso', ultimoAviso: null });
  await avisar('pedido-de-outro', {}, 'chave-errada');
  assert.equal((await square()).ultimoAviso, null);
  await avisar('pedido-de-outro');
  assert.ok((await square()).ultimoAviso);
  const testar = async () => (await chamar('POST /api/doutor/square', undefined, s)).corpo;
  assert.equal((await testar()).ok, true);
  for (const [chave, valor, trecho] of [['SQUARE_LOCATION_ID', 'sumiu', 'SQUARE_LOCATION_ID'], ['SQUARE_LOCATION_ID', 'reais', 'BRL'], ['SQUARE_LOCATION_ID', 'sem-cartao', 'liberada'], ['SQUARE_ACCESS_TOKEN', 'recusado', 'SQUARE_ACCESS_TOKEN'], ['SQUARE_ACCESS_TOKEN', '', 'Faltam'], ['SQUARE_URL', 'http://localhost:1', 'não respondeu']]) {
    Object.assign(process.env, { SQUARE_ACCESS_TOKEN: 's', SQUARE_LOCATION_ID: 'L', SQUARE_URL: base, [chave]: valor });
    const r = await testar();
    assert.equal(r.ok, false, valor);
    assert.ok(r.mensagem.includes(trecho), r.mensagem);
  }
  assert.equal((await square()).SQUARE_ACCESS_TOKEN, true);
});
test('sem Square configurado, avisa em vez de quebrar', async () => {
  process.env.SQUARE_ACCESS_TOKEN = '';
  const { h } = await novo();
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamentoOnline, false);
  assert.equal((await chamar('POST /api/pagamento', undefined, h)).status, 503);
});
test('destinatários: começa com EMAIL_PARA, inclui, remove e o e-mail segue a lista', async () => {
  const s = await entrar();
  const emails = async () => (await chamar('GET /api/doutor/configuracoes', undefined, s)).corpo.emails;
  const incluir = (email) => chamar('POST /api/doutor/emails', { email }, s);
  const remover = (email) => chamar('DELETE /api/doutor/emails', { email }, s);
  assert.deepEqual(await emails(), ['destino@exemplo.com']);
  assert.equal((await remover('destino@exemplo.com')).status, 409);
  assert.equal((await incluir('  Segundo@Exemplo.com ')).status, 201);
  assert.deepEqual(await emails(), ['destino@exemplo.com', 'segundo@exemplo.com']);
  for (const [email, st] of [['segundo@exemplo.com', 409], ['sem-arroba', 422], ['', 422], ['a@b.com,c@d.com', 422]]) assert.equal((await incluir(email)).status, st, email);
  await novo();
  assert.deepEqual((await recebidos('/emails')).at(-1).corpo.to, ['destino@exemplo.com', 'segundo@exemplo.com']);
  assert.equal((await remover('destino@exemplo.com')).status, 200);
  assert.equal((await remover('ninguem@exemplo.com')).status, 409);
  await novo();
  assert.deepEqual((await recebidos('/emails')).at(-1).corpo.to, ['segundo@exemplo.com']);
  assert.ok((await sql("select 1 from acessos where acao = 'removeu o destinatário destino@exemplo.com'")).length);
});
test('sem EMAIL_PARA, a lista do painel basta para enviar', async () => {
  process.env.EMAIL_PARA = '';
  const s = await entrar();
  assert.equal((await chamar('GET /api/saude')).corpo.email, false);
  await chamar('POST /api/doutor/emails', { email: 'painel@exemplo.com' }, s);
  assert.equal((await chamar('GET /api/saude')).corpo.email, true);
  await novo();
  assert.deepEqual((await recebidos('/emails')).at(-1).corpo.to, ['painel@exemplo.com']);
});
test('a lista de destinatários para em 20', async () => {
  const s = await entrar();
  const st = [];
  for (let i = 0; i < 20; i++) st.push((await chamar('POST /api/doutor/emails', { email: `p${i}@exemplo.com` }, s)).status);
  assert.deepEqual(st, [...Array(19).fill(201), 409]);
});
test('formas de pagamento: desligar some para o paciente; sem cartão não há Square; fica ao menos uma', async () => {
  const { h } = await novo();
  const s = await entrar();
  const mudar = (id, ativa) => chamar('PUT /api/doutor/pagamentos', { id, ativa }, s);
  assert.equal((await mudar('credito', false)).status, 200);
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamentoOnline, true);
  assert.equal((await chamar('POST /api/pagamento', undefined, h)).status, 200);
  await mudar('debito', false);
  assert.deepEqual((await chamar('GET /api/pagamentos')).corpo, { formas: ['zelle', 'transferencia'] });
  assert.equal((await chamar('GET /api/cadastro', undefined, h)).corpo.pagamentoOnline, false);
  assert.equal((await chamar('POST /api/pagamento', undefined, h)).status, 409);
  await mudar('zelle', false);
  assert.equal((await mudar('transferencia', false)).status, 409);
  assert.deepEqual((await mudar('credito', true)).corpo.formas, ['credito', 'transferencia']);
  for (const [id, ativa] of [['pix', true], ['zelle', 'sim'], [undefined, true]]) assert.equal((await mudar(id, ativa)).status, 422);
});
test('saúde diz o que está ligado sem mostrar chaves', async () => {
  const { corpo } = await chamar('GET /api/saude');
  assert.deepEqual(corpo, { ok: true, banco: true, login: true, email: true, pagamento: true, avisoDePagamento: true });
});
test('endereço desconhecido é 404', async () => assert.equal((await chamar('GET /api/nada')).status, 404));

test('idioma: opções gravadas em português, link do Square e volta no idioma do paciente', async () => {
  const idioma = { 'x-idioma': 'fr' };
  const { corpo } = await chamar('POST /api/cadastro', { respostas: cadastro() }, idioma);
  const h = { 'x-cadastro': corpo.token, ...idioma };
  assert.equal((await chamar('PUT /api/triagem', { respostas: triagem({ altura: '1' }) }, h)).corpo.erros.altura, 'Indiquez un nombre entre 40 et 250.');
  assert.equal((await chamar('PUT /api/triagem', { respostas: triagem() }, h)).status, 200);
  const [p] = await sql('select id, idioma, cadastro, triagem from pacientes');
  assert.deepEqual([p.idioma, p.cadastro.trial, p.triagem.genero], ['fr', ['Lesão medular'], 'Feminino']);
  const url = (await chamar('POST /api/pagamento', undefined, h)).corpo.url;
  const pedido = (await recebidos(LINKS)).at(-1).corpo;
  assert.equal(pedido.quick_pay.name, 'Conseil en recherche clinique (3 mois)');
  assert.equal(pedido.checkout_options.redirect_url, 'https://site.exemplo/fr/cadastro?pago=1');
  // Trocar de idioma depois não cria outra cobrança.
  assert.equal((await chamar('POST /api/pagamento', undefined, { ...h, 'x-idioma': 'it' })).corpo.url, url);
  assert.equal((await chamar(`GET /api/doutor/pacientes/${p.id}`, undefined, await entrar())).corpo.idioma, 'fr');
});
test('idioma desconhecido vira português', async () => {
  await chamar('POST /api/cadastro', { respostas: cadastro() }, { 'x-idioma': "x'; drop" });
  assert.equal((await sql('select idioma from pacientes'))[0].idioma, 'pt');
});
