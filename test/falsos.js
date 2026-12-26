// Resend e Square de mentira, para testar e-mail e pagamento sem mandar nada para fora.
// Os pedidos recebidos ficam em GET /recebidos. E-mail para "falha@exemplo.com" é recusado.
import http from 'node:http';
import { fileURLToPath } from 'node:url';

export function criarFalsos() {
  const recebidos = [];
  return http.createServer(async (req, res) => {
    let texto = '';
    for await (const p of req) texto += p;
    const responder = (status, corpo) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(corpo));
    if (req.url === '/recebidos') return responder(200, recebidos);
    if (req.url.startsWith('/pagar/')) return res.writeHead(200, { 'content-type': 'text/html' }).end('<h1>Square de teste</h1>');
    if (req.url.startsWith('/v2/locations/')) {
      if (req.headers.authorization === 'Bearer recusado') return responder(401, {});
      const id = req.url.split('/').pop();
      return id === 'sumiu' ? responder(404, {}) : responder(200, { location: { id, name: 'Local de teste', status: 'ACTIVE', currency: id === 'reais' ? 'BRL' : 'USD', capabilities: id === 'sem-cartao' ? [] : ['CREDIT_CARD_PROCESSING'] } });
    }
    const corpo = texto ? JSON.parse(texto) : null;
    recebidos.push({ url: req.url, autorizacao: req.headers.authorization, corpo });
    if (recebidos.length > 500) recebidos.shift();
    if (req.url === '/emails') return corpo.reply_to === 'falha@exemplo.com' ? responder(500, { message: 'fora do ar' }) : responder(200, { id: 'email-teste' });
    if (req.url === '/v2/online-checkout/payment-links') {
      const id = corpo.idempotency_key;
      return responder(200, { payment_link: { id: `link-${id}`, order_id: `pedido-${id}`, url: `http://localhost:${req.socket.localPort}/pagar/${id}` } });
    }
    return responder(404, {});
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) criarFalsos().listen(Number(process.env.PORT) || 3101);
