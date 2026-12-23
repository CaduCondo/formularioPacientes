// Ajustes que o doutor muda no painel: quem recebe os e-mails e quais formas de pagamento aparecem.
import { FORMAS_PAGAMENTO } from '../public/formularios.js';
import { sql } from './banco.js';
import { config } from './config.js';

const MAXIMO = 20;

/** Quem recebe os cadastros. Enquanto ninguém mexe na lista do painel, vale EMAIL_PARA. */
export async function destinatarios() {
  const linhas = await sql('select email from destinatarios order by criado_em, email');
  return linhas.length ? linhas.map((l) => l.email) : iniciais();
}
const iniciais = () => [...new Set(config().email.para.map((e) => e.toLowerCase()))];

// Na primeira mudança, EMAIL_PARA entra na lista: quem já recebia continua recebendo até ser removido.
const gravarIniciais = () => sql('insert into destinatarios (email) select unnest($1::text[]) where not exists (select 1 from destinatarios) on conflict do nothing', [iniciais()]);

/** Devolve o motivo quando não dá para incluir. */
export async function incluirDestinatario(email) {
  await gravarIniciais();
  const atuais = await destinatarios();
  if (atuais.includes(email)) return 'Este e-mail já está na lista.';
  if (atuais.length >= MAXIMO) return `A lista aceita até ${MAXIMO} e-mails.`;
  await sql('insert into destinatarios (email) values ($1) on conflict do nothing', [email]);
  return null;
}

export async function removerDestinatario(email) {
  await gravarIniciais();
  const [saiu] = await sql('delete from destinatarios where email = $1 and (select count(*) from destinatarios) > 1 returning email', [email]);
  if (saiu) return null;
  return (await destinatarios()).includes(email) ? 'Precisa ficar pelo menos um e-mail. Inclua outro antes de remover este.' : 'Este e-mail não está na lista.';
}

/** Ids das formas ligadas, na ordem do cadastro. Sem registro no banco, a forma está ligada. */
export async function formasAtivas() {
  const desligadas = (await sql('select id from formas_pagamento where not ativa')).map((l) => l.id);
  return FORMAS_PAGAMENTO.map((f) => f.id).filter((id) => !desligadas.includes(id));
}

export async function alternarForma(id, ativa) {
  if (!ativa && (await formasAtivas()).every((x) => x === id)) return 'Precisa ficar pelo menos uma forma de pagamento ligada.';
  await sql('insert into formas_pagamento (id, ativa) values ($1, $2) on conflict (id) do update set ativa = excluded.ativa', [id, ativa]);
  return null;
}
