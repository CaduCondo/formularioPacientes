// Página inicial: mostra só as formas de pagamento ligadas no painel. Sem resposta da API, fica o texto do HTML.
import { fraseDasFormas } from '/formularios.js';
import { api } from '/tela.js';

const r = await api('GET', '/pagamentos');
if (r.ok) {
  const frase = fraseDasFormas(r.dados.formas);
  document.getElementById('formas').textContent = `${frase[0].toUpperCase()}${frase.slice(1)}.`;
}
