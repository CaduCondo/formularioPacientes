// Função única da Vercel. O vercel.json manda /api/qualquer/coisa para cá com o caminho em ?rota=.
import { responder } from '../src/http.js';

// O corpo precisa chegar cru: a assinatura do Square é calculada sobre o texto exato.
export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  const { searchParams } = new URL(req.url, 'http://x');
  const rota = searchParams.get('rota') || '';
  searchParams.delete('rota');
  return responder(req, res, `/api/${rota}`, searchParams);
}
