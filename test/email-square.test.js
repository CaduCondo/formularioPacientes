import test from 'node:test';
import assert from 'node:assert/strict';
import { montarEmail } from '../src/email.js';
import { pagamentoConcluido } from '../src/square.js';
import { assinaturaSquare, iguais, lerCookie, normalizar } from '../src/seguranca.js';
import { cadastro, triagem } from './massa.js';

const paciente = (mais) => ({ nome: 'Joana', email: 'joana@exemplo.com', telefone: '+55 11 91234-5678', cadastro: cadastro(), triagem: triagem(), pagamento: 'pendente', finalizado_em: new Date('2026-01-02T15:00:00Z'), ...mais });

test('e-mail traz os dois formulários em HTML e em texto', () => {
  const { assunto, html, texto } = montarEmail(paciente(), 'https://site.exemplo');
  assert.equal(assunto, 'Novo cadastro de paciente: Joana');
  for (const t of [html, texto]) for (const parte of ['Rua das Flores, 10', 'Queda de bicicleta', '4 de 6', 'Não respondido']) assert.ok(t.includes(parte), parte);
  assert.ok(html.includes('2 de janeiro de 2026'));
  assert.ok(html.includes('https://site.exemplo/doutor'));
});
test('e-mail sem triagem avisa que ela não foi preenchida', () => assert.ok(montarEmail(paciente({ triagem: null }), '').html.includes('não preencheu a pré-triagem')));
test('conteúdo do paciente nunca vira HTML no e-mail', () => {
  const { html, assunto } = montarEmail(paciente({ nome: '<img src=x>\r\nBcc: x', cadastro: cadastro({ cidade: '<script>1</script>' }) }), '');
  assert.ok(!html.includes('<script>') && !html.includes('<img src=x>'));
  assert.ok(!/[\r\n]/.test(assunto));
});

const aviso = (p, type = 'payment.updated') => ({ type, data: { object: { payment: { id: 'pg1', order_id: 'ped1', status: 'COMPLETED', amount_money: { amount: 32000, currency: 'USD' }, ...p } } } });
test('só pagamento concluído, em dólar e do valor cheio conta como pago', () => {
  assert.deepEqual(pagamentoConcluido(aviso({})), { pedido: 'ped1', pagamento: 'pg1' });
  for (const a of [aviso({ status: 'APPROVED' }), aviso({ order_id: undefined }), aviso({ amount_money: { amount: 31999, currency: 'USD' } }), aviso({ amount_money: { amount: 32000, currency: 'BRL' } }), aviso({ amount_money: undefined }), aviso({}, 'refund.updated'), {}, null]) assert.equal(pagamentoConcluido(a), null);
});
test('assinatura do Square confere com valor calculado à parte (openssl)', () => {
  assert.equal(assinaturaSquare('chave', 'https://a.b/c', '{"x":1}'), 'tbHtno+D5V9N2wxBFTflZJPW6HYrwulzbDqgSuepoFU=');
});
test('comparação segura, cookie e normalização', () => {
  assert.ok(iguais('a', 'a') && !iguais('a', 'ab'));
  assert.equal(lerCookie('x=1; sessao=abc=d', 'sessao'), 'abc=d');
  assert.equal(lerCookie(undefined, 'sessao'), '');
  assert.equal(normalizar('  João  da CONCEIÇÃO '), 'joao da conceicao');
});
