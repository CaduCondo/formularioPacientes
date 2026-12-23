// Pagamento no Square: um link por paciente. O link criado pela API é de uso único e o número do pedido
// (order_id) é o que liga o aviso de pagamento ao paciente certo.
import { config, MOEDA, VALOR_CENTAVOS } from './config.js';
import { assinaturaSquare, iguais } from './seguranca.js';

const VERSAO = '2026-12-16';

export async function criarLink(p) {
  const c = config();
  const r = await fetch(`${c.square.url}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.square.token}`, 'square-version': VERSAO, 'content-type': 'application/json' },
    body: JSON.stringify({
      idempotency_key: p.id, // dois cliques devolvem o mesmo link
      quick_pay: { name: 'Consultoria em pesquisa clínica (3 meses)', price_money: { amount: VALOR_CENTAVOS, currency: MOEDA }, location_id: c.square.local },
      checkout_options: { redirect_url: `${c.siteUrl}/cadastro` },
      pre_populated_data: { buyer_email: p.email },
      payment_note: `Cadastro ${p.id}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Square respondeu ${r.status}`);
  const { payment_link: l } = await r.json();
  if (!l?.url || !l?.order_id) throw new Error('Square não devolveu o link');
  return { url: l.url, pedido: l.order_id };
}

export const urlDoAviso = () => `${config().siteUrl}/api/square/aviso`;

export function avisoVerdadeiro(corpo, assinatura) {
  const chave = config().square.chaveWebhook;
  return !!chave && !!assinatura && iguais(assinaturaSquare(chave, urlDoAviso(), corpo), assinatura);
}

/** Do aviso do Square, tira o pagamento concluído do valor certo; null para qualquer outra coisa. */
export function pagamentoConcluido(aviso) {
  if (!['payment.created', 'payment.updated'].includes(aviso?.type)) return null;
  const p = aviso.data?.object?.payment;
  if (p?.status !== 'COMPLETED' || !p.order_id) return null;
  const m = p.amount_money;
  if (m?.currency !== MOEDA || !(m.amount >= VALOR_CENTAVOS)) return null;
  return { pedido: p.order_id, pagamento: p.id };
}
