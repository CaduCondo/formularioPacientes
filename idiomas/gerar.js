// npm run idiomas: das tabelas desta pasta e das páginas em português, gera as páginas e os textos de cada idioma em public/.
// Não edite public/en, public/en.html, public/idiomas/ e afins à mão: eles são refeitos aqui, e um teste confere se estão em dia.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDIOMAS, tradutor } from '../public/idiomas.js';
import { TEXTOS } from './formularios.js';
import { textosDe } from './ordem.js';
import { IGUAIS, PAGINAS } from './paginas.js';

const publico = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');
const MARCA = /<!-- idiomas -->[\s\S]*?<!-- \/idiomas -->/;
const ARQUIVOS = ['index', 'cadastro', 'privacidade'];
const endereco = (nome, idioma) => (nome === 'index' ? idioma.prefixo || '/' : `${idioma.prefixo}/${nome}`);

/** Troca cada texto visível (entre tags e nos atributos lidos por pessoas) por `trocar(texto)`. */
export function trocarTextos(html, trocar) {
  const manter = (t) => { const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[2] ? m[1] + trocar(m[2]) + m[3] : t; };
  return html.split(/(<!--[\s\S]*?-->|<[^>]+>)/).map((parte) => {
    if (parte.startsWith('<!')) return parte;
    if (!parte.startsWith('<')) return manter(parte);
    if (parte.startsWith('<meta') && !parte.includes('name="description"')) return parte;
    return parte.replace(/ (alt|aria-label|content)="([^"]+)"/g, (_, nome, v) => ` ${nome}="${trocar(v)}"`);
  }).join('');
}

/** O seletor funciona sem JavaScript: é um <details> com links. */
function seletor(nome, atual, t) {
  const links = IDIOMAS.map((i) => `<li><a href="${endereco(nome, i)}" lang="${i.lang}" hreflang="${i.lang}"${i === atual ? ' aria-current="true"' : ''}>${i.nome}</a></li>`).join('');
  return `<!-- idiomas --><details class="idiomas"><summary aria-label="${t('Idioma: {nome}', { nome: atual.nome })}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3.5 9h17M3.5 15h17M12 3c-5 5.5-5 12.5 0 18M12 3c5 5.5 5 12.5 0 18"/></svg><span class="por-extenso">${atual.nome}</span><span class="sigla">${atual.sigla}</span></summary><ul>${links}</ul></details><!-- /idiomas -->`;
}

/** Devolve { arquivo: conteúdo } de tudo que é gerado. Falha se faltar tradução de algum texto das páginas. */
export function gerar() {
  const saida = {};
  for (const idioma of IDIOMAS) {
    const portugues = idioma.id === 'pt';
    const textos = portugues ? {} : { ...textosDe(TEXTOS, idioma.id), ...textosDe(PAGINAS, idioma.id) };
    const t = tradutor(textos);
    if (!portugues) saida[`idiomas/${idioma.id}.js`] = `// Gerado por npm run idiomas. Não edite: mude idiomas/formularios.js.\nexport default ${JSON.stringify(textosDe(TEXTOS, idioma.id), null, 1)};\n`;
    for (const nome of ARQUIVOS) {
      let html = readFileSync(path.join(publico, `${nome}.html`), 'utf8').replace(MARCA, '<!-- idiomas --><!-- /idiomas -->');
      if (!portugues) {
        html = trocarTextos(html, (texto) => {
          if (texto in textos) return textos[texto];
          if (IGUAIS.has(texto)) return texto;
          throw new Error(`Sem tradução em idiomas/paginas.js (${nome}.html): ${texto}`);
        })
          .replace('<html lang="pt-BR">', `<html lang="${idioma.lang}">`)
          .replace(/href="\/(cadastro|privacidade)?"/g, (_, p) => `href="${endereco(p || 'index', idioma)}"`)
          .replace('<!doctype html>', `<!doctype html>\n<!-- Gerado por npm run idiomas. Não edite: mude public/${nome}.html e idiomas/. -->`);
      }
      html = html.replace(MARCA, () => seletor(nome, idioma, t));
      saida[portugues ? `${nome}.html` : nome === 'index' ? `${idioma.id}.html` : `${idioma.id}/${nome}.html`] = html;
    }
  }
  return saida;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [arquivo, conteudo] of Object.entries(gerar())) {
    const destino = path.join(publico, arquivo);
    mkdirSync(path.dirname(destino), { recursive: true });
    writeFileSync(destino, conteudo);
  }
}
