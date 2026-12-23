// E-mail com todas as respostas do paciente. Tabelas e estilo na própria tag porque é o que os leitores de e-mail aceitam.
import { CADASTRO, TRIAGEM, resumo } from '../public/formularios.js';
import { config } from './config.js';

export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const br = (t) => esc(t).replace(/\n/g, '<br>');
const FONTE = "font-family:'Segoe UI',Helvetica,Arial,sans-serif";
const quando = (d) => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'long', timeStyle: 'short' });

function secaoHtml(s) {
  const linhas = s.itens.map((i) => `<tr><td style="padding:10px 0;border-top:1px solid #e3e8ef;${FONTE}">
<div style="font-size:13px;line-height:18px;color:#5b6577">${esc(i.rotulo)}</div>
<div style="font-size:15px;line-height:22px;color:${i.texto ? '#101c40' : '#8a93a3'};padding-top:2px">${i.texto ? br(i.texto) : 'Não respondido'}</div></td></tr>`).join('');
  return `<tr><td style="padding:24px 32px 0"><div style="${FONTE};font-size:17px;font-weight:700;color:#951f63;padding-bottom:8px">${esc(s.titulo)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${linhas}</table></td></tr>`;
}

const tituloFormulario = (t) => `<tr><td style="padding:32px 32px 0"><div style="${FONTE};background:#eaf2f6;border-radius:8px;padding:12px 16px;font-size:18px;font-weight:700;color:#101c40">${esc(t)}</div></td></tr>`;

export function montarEmail(p, siteUrl) {
  const blocos = [{ titulo: `Formulário 1: ${CADASTRO.titulo}`, secoes: resumo(CADASTRO, p.cadastro) }];
  if (p.triagem) blocos.push({ titulo: `Formulário 2: ${TRIAGEM.titulo}`, secoes: resumo(TRIAGEM, p.triagem) });
  const semTriagem = p.triagem ? '' : `<tr><td style="padding:24px 32px 0;${FONTE};font-size:15px;color:#5b6577">O paciente não preencheu a pré-triagem de lesão medular.</td></tr>`;
  const pago = p.pagamento === 'pago' ? 'Pago' : 'Pagamento pendente';
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Novo cadastro</title></head>
<body style="margin:0;background:#f3f5f9"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#ffffff;border-radius:12px">
<tr><td style="background:#101c40;border-radius:12px 12px 0 0;padding:28px 32px;${FONTE}">
<div style="font-size:14px;color:#c9d3ea">Brain Leap Consulting</div>
<div style="font-size:24px;line-height:32px;font-weight:700;color:#ffffff;padding-top:6px">${esc(p.nome)}</div>
<div style="font-size:14px;line-height:22px;color:#c9d3ea;padding-top:6px">${esc(p.email)}<br>${esc(p.telefone)}<br>Cadastro concluído em ${esc(quando(p.finalizado_em))}. ${pago}.</div></td></tr>
${blocos.map((b) => tituloFormulario(b.titulo) + b.secoes.map(secaoHtml).join('')).join('')}${semTriagem}
<tr><td style="padding:32px" align="center"><a href="${esc(siteUrl)}/doutor" style="${FONTE};display:inline-block;background:#951f63;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:12px 24px;border-radius:8px">Abrir a área do doutor</a></td></tr>
<tr><td style="padding:0 32px 28px;${FONTE};font-size:12px;line-height:18px;color:#5b6577">Este e-mail contém dados de saúde. Não encaminhe sem necessidade.</td></tr>
</table></td></tr></table></body></html>`;
  const texto = [`Novo cadastro: ${p.nome}`, `${p.email} | ${p.telefone}`, pago, '',
    ...blocos.flatMap((b) => [`=== ${b.titulo} ===`, ...b.secoes.flatMap((s) => ['', `## ${s.titulo}`, ...s.itens.map((i) => `${i.rotulo}: ${i.texto || 'Não respondido'}`)]), ''])].join('\n');
  return { assunto: `Novo cadastro de paciente: ${String(p.nome).replace(/[\r\n]+/g, ' ')}`, html, texto };
}

/** Devolve true se o provedor aceitou. Nunca lança: falha de e-mail não pode derrubar o cadastro. */
export async function enviarCadastro(p) {
  const c = config();
  if (!c.email.chave || !c.email.para.length) { console.warn('E-mail não configurado (RESEND_API_KEY, EMAIL_PARA).'); return false; }
  const { assunto, html, texto } = montarEmail(p, c.siteUrl);
  try {
    const r = await fetch(`${c.email.url}/emails`, {
      method: 'POST',
      headers: { authorization: `Bearer ${c.email.chave}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: c.email.de, to: c.email.para, reply_to: p.email, subject: assunto, html, text: texto }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.error(`E-mail recusado pelo provedor (status ${r.status}).`);
    return r.ok;
  } catch (e) { console.error('Falha ao enviar e-mail:', e.name); return false; }
}
