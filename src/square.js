// Pagamento no Square: um link por paciente. O link criado pela API é de uso único e o número do pedido
// (order_id) é o que liga o aviso de pagamento ao paciente certo.
import { config, MOEDA, VALOR_CENTAVOS } from './config.js';
import { acharIdioma } from '../public/idiomas.js';
import { traducao } from './idiomas.js';
import { assinaturaSquare, iguais } from './seguranca.js';

const VERSAO = '2026-12-16';

/** O paciente vê o nome do serviço no idioma dele e volta para o cadastro no mesmo idioma. */
export async function criarLink(p, idioma = 'pt') {
  const c = config();
  const r = await fetch(`${c.square.url}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.square.token}`, 'square-version': VERSAO, 'content-type': 'application/json' },
    body: JSON.stringify({
      // Dois cliques devolvem o mesmo link. O idioma entra porque o Square recusa a mesma chave com outro conteúdo.
      idempotency_key: idioma === 'pt' ? p.id : `${p.id}-${idioma}`,
      quick_pay: { name: traducao(idioma)('Consultoria em pesquisa clínica (3 meses)'), price_money: { amount: VALOR_CENTAVOS, currency: MOEDA }, location_id: c.square.local },
      checkout_options: {
        redirect_url: `${c.siteUrl}${acharIdioma(idioma).prefixo}/cadastro?pago=1`,
        accepted_payment_methods: { apple_pay: true, google_pay: true, bank_account: false }, // débito em conta demora dias para confirmar
      },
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

/** Pergunta ao Square se as chaves servem, sem criar cobrança. Devolve o que mostrar no painel. */
export async function testarSquare() {
  const c = config().square;
  if (!c.token || !c.local) return { ok: false, mensagem: 'Faltam chaves do Square na Vercel.' };
  let r;
  try {
    r = await fetch(`${c.url}/v2/locations/${encodeURIComponent(c.local)}`, { headers: { authorization: `Bearer ${c.token}`, 'square-version': VERSAO }, signal: AbortSignal.timeout(10_000) });
  } catch { return { ok: false, mensagem: 'O Square não respondeu. Tente de novo em alguns minutos.' }; }
  if (r.status === 401) return { ok: false, mensagem: 'O Square recusou a chave SQUARE_ACCESS_TOKEN. Copie de novo o Access token, na aba Production.' };
  if (!r.ok) return { ok: false, mensagem: `O Square não achou o local (resposta ${r.status}). Confira SQUARE_LOCATION_ID.` };
  const { location: l } = await r.json();
  if (l?.status !== 'ACTIVE') return { ok: false, mensagem: 'Este local está inativo no Square.' };
  if (l.currency !== MOEDA) return { ok: false, mensagem: `Este local recebe em ${l.currency}, e a consultoria é cobrada em ${MOEDA}.` };
  if (!l.capabilities?.includes('CREDIT_CARD_PROCESSING')) return { ok: false, mensagem: 'A conta do Square ainda não está liberada para receber cartão. Termine a ativação no Square.' };
  return { ok: true, mensagem: `Tudo certo: o Square respondeu pelo local "${l.name}".` };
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
