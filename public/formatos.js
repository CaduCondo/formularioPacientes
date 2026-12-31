// Data e telefone no formato de cada idioma. A tela mostra no formato do paciente; o que se grava é sempre igual:
// data em AAAA-MM-DD e telefone com + e código do país.

const TAMANHO = { d: 2, m: 2, a: 4 };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dataCompleta = (v) => ISO.test(v || '');

/** Põe as barras enquanto a pessoa digita. `ordem` é 'dma', 'mda' ou 'amd'. Aceita também a data gravada (e o preenchimento automático). */
export function formatarData(texto, ordem) {
  const t = String(texto || '').trim();
  if (ISO.test(t)) { const [a, m, d] = t.split('-'); return [...ordem].map((p) => ({ a, m, d })[p]).join('/'); }
  const partes = [''];
  for (const letra of t) {
    const tamanho = TAMANHO[ordem[partes.length - 1]];
    const atual = partes.at(-1);
    if (/\d/.test(letra)) {
      if (atual.length < tamanho) partes[partes.length - 1] += letra;
      else if (partes.length < 3) partes.push(letra);
    } else if (atual && partes.length < 3) { // "3/" vira "03/"
      partes[partes.length - 1] = atual.padStart(tamanho, '0');
      partes.push('');
    }
  }
  return partes.join('/');
}

/** Texto digitado vira AAAA-MM-DD; '' se ainda está incompleto. Não confere se o dia existe: isso é da validação. */
export function lerData(texto, ordem) {
  const partes = formatarData(texto, ordem).split('/');
  if (partes.length < 3 || partes.some((p, i) => !p || (ordem[i] === 'a' && p.length < 4))) return '';
  const p = Object.fromEntries(partes.map((x, i) => [ordem[i], x.padStart(2, '0')]));
  return `${p.a}-${p.m}-${p.d}`;
}

// Países dos idiomas do site. `tamanhos`: dígitos depois do código. `local`: dígitos de um celular digitado sem o código.
const PAISES = {
  1: { tamanhos: [10], local: 10, modelo: '(###) ###-####' },
  33: { tamanhos: [9], local: 9, modelo: '# ## ## ## ##', zero: true }, // na França o 0 da frente cai depois do +33
  34: { tamanhos: [9], local: 9, modelo: '### ## ## ##' },
  39: { tamanhos: [8, 9, 10, 11], local: 10, modelo: '### ### ####' },
  55: { tamanhos: [10, 11], local: 11, modelo: '## #####-####' },
  86: { tamanhos: [10, 11], local: 11, modelo: '### #### ####' },
};
const digitos = (t) => t.replace(/\D/g, '');

/** Separa código e número. Vale o último "+": quem cola "+55..." depois do código já escrito não erra. */
function separar(texto) {
  const t = String(texto || '').trim().replace(/^00/, '+');
  const i = t.lastIndexOf('+');
  if (i < 0) return { todos: digitos(t) };
  const todos = digitos(t.slice(i));
  const ddi = Object.keys(PAISES).find((x) => todos.startsWith(x));
  let numero = ddi && todos.slice(ddi.length);
  if (ddi && PAISES[ddi].zero) numero = numero.replace(/^0/, '');
  return { internacional: true, todos, ddi, numero };
}

/** Número de país do site: confere a quantidade de dígitos. De outro país: basta o código e o tamanho internacional. */
export function telefoneValido(texto) {
  if (!/^[\d\s()+.-]+$/.test(texto)) return false;
  const { internacional, todos, ddi, numero } = separar(texto);
  return !!internacional && (ddi ? PAISES[ddi].tamanhos.includes(numero.length) : todos.length >= 8 && todos.length <= 15 && todos[0] !== '0');
}

/** Arruma o número. Sem "+", só entende como do país do idioma quando o tamanho é exato; na dúvida devolve como foi digitado. */
export function formatarTelefone(texto, ddiDoIdioma) {
  let { internacional, todos, ddi, numero } = separar(texto);
  if (!/^[\d\s()+.-]+$/.test(texto || '')) return texto || '';
  if (!internacional) {
    const pais = PAISES[ddiDoIdioma];
    numero = pais.zero ? todos.replace(/^0/, '') : todos;
    if (numero.length !== pais.local) return texto;
    ddi = ddiDoIdioma;
  }
  if (!ddi || !PAISES[ddi].tamanhos.includes(numero.length)) return internacional && todos ? String(texto).trim().replace(/^00/, '+').replace(/^.*(?=\+)/, '') : texto;
  let modelo = PAISES[ddi].modelo;
  if (ddi === '55' && numero.length === 10) modelo = '## ####-####';
  const cabem = modelo.replace(/[^#]/g, '').length;
  let i = 0;
  const arrumado = numero.length > cabem ? numero : modelo.replace(/#/g, () => numero[i++] ?? '').trim();
  return `+${ddi} ${arrumado}`;
}
