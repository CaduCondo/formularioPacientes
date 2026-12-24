// CPF: usado na tela de configurações e na validação do servidor.
export const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');

/** Confere os dois dígitos verificadores. Aceita com ou sem pontuação. */
export function cpfValido(valor) {
  if (!/^[\d.\-\s]*$/.test(String(valor ?? ''))) return false;
  const n = soDigitos(valor);
  if (!/^\d{11}$/.test(n) || /^(\d)\1+$/.test(n)) return false;
  const digito = (ate) => { let soma = 0; for (let i = 0; i < ate; i++) soma += +n[i] * (ate + 1 - i); return (soma * 10) % 11 % 10; };
  return digito(9) === +n[9] && digito(10) === +n[10];
}

/** 11 dígitos viram 000.000.000-00; qualquer outra coisa fica como foi digitada. */
export const formatarCpf = (valor) => { const n = soDigitos(valor); return n.length === 11 ? n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : String(valor ?? ''); };
