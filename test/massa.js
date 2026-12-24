// Massa de teste: pessoas inventadas. Nunca usar dados de pacientes de verdade.
import { CADASTRO, LESAO_MEDULAR } from '../public/formularios.js';

export const SENHA = 'senha-so-para-testes';
export const CHAVE_WEBHOOK = 'chave-de-teste';

/** CPF inventado, com os dígitos verificadores certos, a partir de um número. */
export function cpfInventado(n) {
  const d = [...String(n).padStart(9, '0').slice(-9)].map(Number);
  for (const ate of [9, 10]) d.push((d.reduce((soma, v, i) => soma + v * (ate + 1 - i), 0) * 10) % 11 % 10);
  return d.join('');
}

export const cadastro = (mais = {}) => ({
  concordancias: CADASTRO.secoes[0].campos[0].opcoes,
  nome: 'Joana Exemplo da Silva', nascimento: '1980-02-29', telefone: '+55 11 91234-5678', email: 'joana@exemplo.com',
  endereco: 'Rua das Flores, 10', complemento: 'Apto 2', cidade: 'São Paulo', estado: 'SP', cep: '01000-000', trial: [LESAO_MEDULAR], ...mais,
});

export const triagem = (mais = {}) => ({
  nome: 'Joana', sobrenome: 'Exemplo da Silva', genero: 'Feminino', ano_nascimento: '1980', telefone: '+55 11 91234-5678', email: 'joana@exemplo.com',
  cidade: 'São Paulo', pais: 'Brasil', altura: '165', peso: '60', peso_unidade: 'kg',
  lesao_ano: '2015', lesao_causa: 'Queda de bicicleta', lesao_local: 'T6', dor: 'Sim', dor_limita: '4', dor_tipos: 'Uma, nas costas', ...mais,
});
