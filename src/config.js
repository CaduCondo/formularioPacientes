// Configuração lida do ambiente. Lida a cada chamada para os testes poderem trocar valores.
const v = (nome, padrao = '') => (process.env[nome] || padrao).trim();

export const VALOR_CENTAVOS = 32000;
export const MOEDA = 'USD';

export function config() {
  const dominio = v('VERCEL_PROJECT_PRODUCTION_URL');
  return {
    siteUrl: (v('SITE_URL') || (dominio ? `https://${dominio}` : 'http://localhost:3000')).replace(/\/+$/, ''),
    limiteCadastros: Number(v('LIMITE_CADASTROS', '20')), // por hora, por endereço IP
    admin: { usuario: v('ADMIN_USUARIO'), senha: process.env.ADMIN_SENHA || '' },
    email: {
      chave: v('RESEND_API_KEY'),
      para: v('EMAIL_PARA').split(',').map((s) => s.trim()).filter(Boolean),
      de: v('EMAIL_DE', 'Brain Leap Cadastros <noreply@duvoenterprise.com.br>'),
      url: v('RESEND_URL', 'https://api.resend.com'),
    },
    square: {
      token: v('SQUARE_ACCESS_TOKEN'),
      local: v('SQUARE_LOCATION_ID'),
      chaveWebhook: v('SQUARE_WEBHOOK_KEY'),
      url: v('SQUARE_URL', 'https://connect.squareup.com'), // sandbox: https://connect.squareupsandbox.com
    },
  };
}

/** Só diz se cada parte está ligada; nunca devolve o valor. */
export function situacao(para = config().email.para) {
  const c = config();
  return {
    login: senhaAceitavel(c.admin),
    email: !!(c.email.chave && para.length),
    pagamento: !!(c.square.token && c.square.local && c.square.chaveWebhook), // sem o aviso, o pago não apareceria no painel
    avisoDePagamento: !!c.square.chaveWebhook,
  };
}

export const senhaAceitavel = (admin) => !!admin.usuario && admin.senha.length >= 12;
