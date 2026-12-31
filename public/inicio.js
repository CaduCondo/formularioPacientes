// Página inicial: mostra só as formas de pagamento ligadas no painel. Sem resposta da API, fica o texto do HTML.
import { fraseDasFormas } from '/formularios.js';
import { api, idiomaDaPagina } from '/tela.js';

const [r, { idioma, t }] = await Promise.all([api('GET', '/pagamentos'), idiomaDaPagina()]);
if (r.ok) {
  const frase = fraseDasFormas(r.dados.formas, t, idioma.lang);
  document.getElementById('formas').textContent = `${frase[0].toUpperCase()}${frase.slice(1)}${t('.')}`;
}
