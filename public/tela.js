// Ajudantes de tela usados pelo cadastro e pela área do doutor.
import { IDIOMAS, tradutor } from '/idiomas.js';

/** Cria um elemento. Texto entra sempre como texto, nunca como HTML. */
export function el(marca, atributos = {}, ...filhos) {
  const e = document.createElement(marca);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'classe') e.className = v;
    else if (['value', 'checked', 'disabled'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false));
  return e;
}

/** Chama a API. Devolve { status, ok, dados }; sem internet, status 0. */
export async function api(metodo, caminho, corpo, cabecalhos = {}) {
  try {
    const r = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: { ...(corpo ? { 'content-type': 'application/json' } : {}), ...cabecalhos },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const dados = await r.json().catch(() => ({ erro: 'Algo deu errado do nosso lado. Tente de novo em instantes.' }));
    return { status: r.status, ok: r.ok, dados };
  } catch {
    return { status: 0, ok: false, dados: { erro: 'Sem conexão. Confira a internet e tente de novo.' } };
  }
}

// Seletor de idioma aberto fecha com Esc ou com clique fora, como um menu comum.
const seletor = document.querySelector('.idiomas');
document.addEventListener('click', (e) => { if (seletor && !seletor.contains(e.target)) seletor.open = false; });
seletor?.addEventListener('keydown', (e) => { if (e.key === 'Escape') { seletor.open = false; seletor.querySelector('summary').focus(); } });

/** Idioma da página (vem do lang do HTML) e a função que traduz para ele. Só baixa a tradução usada. */
export async function idiomaDaPagina() {
  const idioma = IDIOMAS.find((i) => i.lang === document.documentElement.lang) || IDIOMAS[0];
  return { idioma, t: tradutor(idioma.id === 'pt' ? {} : (await import(`/idiomas/${idioma.id}.js`)).default) };
}
