// Ajudantes de tela usados pelo cadastro e pela área do doutor.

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
