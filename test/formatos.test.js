import test from 'node:test';
import assert from 'node:assert/strict';
import { formatarData, formatarTelefone, lerData, telefoneValido } from '../public/formatos.js';
import { CADASTRO, validar } from '../public/formularios.js';
import { IDIOMAS } from '../public/idiomas.js';
import { traducao } from '../src/idiomas.js';
import { cadastro } from './massa.js';

test('a data vai e volta igual em todas as ordens', () => {
  for (const { data } of IDIOMAS) for (const iso of ['1980-03-04', '1980-02-29', '2001-12-31']) assert.equal(lerData(formatarData(iso, data), data), iso);
});
test('as barras entram sozinhas e dígito único ganha zero', () => {
  assert.deepEqual(['3', '31', '311', '31121', '31121980', '311219809'].map((x) => formatarData(x, 'dma')), ['3', '31', '31/1', '31/12/1', '31/12/1980', '31/12/1980']);
  assert.equal(formatarData('3/4/1980', 'mda'), '03/04/1980');
  assert.equal(lerData('1980-3-4', 'amd'), '1980-03-04');
  assert.equal(formatarData('03/', 'dma'), '03/'); // dá para apagar a barra
});
test('data incompleta não vira data', () => { for (const x of ['', '03', '03/04', '03/04/', '03/04/80']) assert.equal(lerData(x, 'dma'), '', x); });
test('mês 31 é recusado, não invertido', () => {
  const iso = lerData('31/12/1980', 'mda');
  assert.equal(validar(CADASTRO, cadastro({ nascimento: iso }), null, traducao('en')).erros.nascimento, 'Check the date. Use month, day and year: MM/DD/YYYY.');
});
test('o exemplo de telefone de cada idioma é aceito e já está no formato certo', () => {
  for (const { id, ddi } of IDIOMAS) {
    const exemplo = traducao(id)('Confira o número e o código do país. Exemplo: +55 11 91234-5678').match(/\+[\d ()-]+\d/)[0];
    assert.ok(exemplo.startsWith(`+${ddi} `) && telefoneValido(exemplo), exemplo);
    assert.equal(formatarTelefone(exemplo.replace(/[ ()-]/g, ''), ddi), exemplo);
  }
});
for (const [digitado, ddi, esperado] of [
  ['11912345678', '55', '+55 11 91234-5678'], ['+551132345678', '55', '+55 11 3234-5678'], ['0033 06 39 98 00 00', '55', '+33 6 39 98 00 00'],
  ['+1 +55 11 91234-5678', '1', '+55 11 91234-5678'], ['+44 7700 900123', '1', '+44 7700 900123'],
  ['11912345678', '1', '11912345678'], ['', '1', ''], ['abc', '1', 'abc'], // na dúvida, fica como foi digitado
]) test(`telefone ${JSON.stringify(digitado)} com o site em +${ddi}`, () => assert.equal(formatarTelefone(digitado, ddi), esperado));
test('telefone sem país, curto ou longo demais é recusado; de outro país é aceito', () => {
  for (const x of ['11912345678', '+55 1191234', '+1 305 555 01234', '+55 55 11 91234-5678', '+0 12345678', '+44', '+1']) assert.equal(telefoneValido(x), false, x);
  for (const x of ['+44 7700 900123', '+351 912 345 678', '+1 (305) 555-0100', '+393123456789']) assert.equal(telefoneValido(x), true, x);
});
