import test from 'node:test';
import assert from 'node:assert/strict';
import { CADASTRO, TRIAGEM, aproveitarCadastro, erroDoCampo, pesEPolegadas, resumo, secoesVisiveis, validar, fraseDasFormas } from '../public/formularios.js';
import { cadastro, triagem } from './massa.js';

const erros = (form, r) => Object.keys(validar(form, r).erros);

test('cadastro completo não tem erros', () => assert.deepEqual(erros(CADASTRO, cadastro()), []));
test('triagem completa não tem erros', () => assert.deepEqual(erros(TRIAGEM, triagem()), []));
test('cadastro vazio aponta cada campo obrigatório', () => assert.deepEqual(erros(CADASTRO, {}),
  ['concordancias', 'nome', 'nascimento', 'telefone', 'email', 'endereco', 'cep', 'cidade', 'estado', 'trial']));

test('é preciso concordar com os quatro itens', () => {
  assert.deepEqual(erros(CADASTRO, cadastro({ concordancias: cadastro().concordancias.slice(0, 3) })), ['concordancias']);
});
test('trial "Outro" exige dizer qual', () => {
  assert.deepEqual(erros(CADASTRO, cadastro({ trial: ['Outro'] })), ['trial_outro']);
  assert.deepEqual(erros(CADASTRO, cadastro({ trial: ['Outro'], trial_outro: 'Distonia' })), []);
});

for (const [campo, ruim] of [['email', 'joana@'], ['email', 'a b@c.com'], ['email', 'x"@c.com'], ['telefone', '123'], ['telefone', 'onze 9999'], ['nascimento', '2023-02-30'], ['nascimento', '2999-01-01'], ['nascimento', '29/02/1980'], ['nome', '   '], ['nome', 'x'.repeat(121)], ['nome', ['lista']], ['trial', ['Inventado']], ['trial', 'Parkinson']]) {
  test(`recusa ${campo} = ${JSON.stringify(ruim).slice(0, 30)}`, () => assert.deepEqual(erros(CADASTRO, cadastro({ [campo]: ruim })), [campo]));
}
for (const [campo, ruim] of [['dor_limita', '7'], ['dor_limita', '2.5'], ['lesao_ano', '1899'], ['lesao_ano', String(new Date().getFullYear() + 1)], ['altura', '1,75'], ['peso', 'abc'], ['lesao_dia', '32'], ['genero', 'x']]) {
  test(`recusa ${campo} = ${ruim}`, () => assert.deepEqual(erros(TRIAGEM, triagem({ [campo]: ruim })), [campo]));
}

test('campo desconhecido não é guardado', () => {
  const { limpas } = validar(CADASTRO, cadastro({ admin: true, __proto__x: 1 }));
  assert.equal('admin' in limpas, false);
});
test('entrada que não é objeto vira formulário vazio', () => { for (const x of [null, 'x', [], 3]) assert.ok(erros(CADASTRO, x).length > 5); });

test('resposta de pergunta escondida é descartada', () => {
  const { limpas } = validar(TRIAGEM, triagem({ dor: 'Não', dor_limita: '5' }));
  assert.equal('dor_limita' in limpas, false);
});
test('seções de saúde sexual seguem o gênero', () => {
  const ids = (g) => secoesVisiveis(TRIAGEM, { genero: g }).map((s) => s.id).filter((i) => i.startsWith('sexual'));
  assert.deepEqual(ids('Masculino'), ['sexual_masculina']);
  assert.deepEqual(ids('Feminino'), ['sexual_feminina']);
  assert.deepEqual(ids('Outro'), ['sexual_masculina', 'sexual_feminina']);
});
test('o detalhe escrito acompanha a escolha', () => {
  const { limpas } = validar(TRIAGEM, triagem({ toque: 'Parcialmente', toque_detalhe: 'só do lado direito' }));
  const itens = resumo(TRIAGEM, limpas).flatMap((s) => s.itens);
  assert.equal(itens.find((i) => i.rotulo.startsWith('Consegue sentir o toque')).texto, 'Parcialmente. só do lado direito');
});
test('resumo formata data, escala, peso e altura', () => {
  const de = (f, r, rotulo) => resumo(f, r).flatMap((s) => s.itens).find((i) => i.rotulo.startsWith(rotulo)).texto;
  assert.equal(de(CADASTRO, cadastro(), 'Data de nascimento'), '29/02/1980');
  assert.equal(de(TRIAGEM, triagem(), 'Quanto limita'), '4 de 6');
  assert.equal(de(TRIAGEM, triagem(), 'Peso'), '60 kg');
  assert.equal(de(TRIAGEM, triagem(), 'Altura'), '165 cm (5 pés e 5 pol)');
});
test('polegadas nunca chegam a 12', () => { for (let cm = 40; cm <= 250; cm++) assert.ok(!/ 12 pol/.test(pesEPolegadas(cm))); });
test('o formulário 2 aproveita os dados do 1', () => {
  const a = aproveitarCadastro(cadastro());
  assert.deepEqual([a.nome, a.sobrenome, a.ano_nascimento, a.endereco], ['Joana', 'Exemplo da Silva', '1980', 'Rua das Flores, 10, Apto 2']);
  assert.equal(aproveitarCadastro({ nome: 'Cher' }).sobrenome, '');
});
test('cada pergunta tem identificador único e condição válida', () => {
  for (const f of [CADASTRO, TRIAGEM]) {
    const ids = f.secoes.flatMap((s) => s.campos.map((c) => c.id));
    assert.equal(new Set(ids).size, ids.length);
    for (const x of f.secoes.flatMap((s) => [s, ...s.campos])) if (x.se) assert.ok(ids.includes(x.se.campo));
  }
});
test('campo opcional vazio é aceito', () => assert.equal(erroDoCampo({ tipo: 'texto' }, ''), null));
test('formas de pagamento viram frase', () => {
  assert.equal(fraseDasFormas(['zelle']), 'Zelle');
  assert.equal(fraseDasFormas(['transferencia', 'credito', 'zelle']), 'cartão de crédito, Zelle ou transferência bancária (wire transfer)');
});
