// Regras da API, sem depender de servidor: a Vercel (api/index.js) e o servidor local (src/servidor.js) chamam `tratar`.
import { CADASTRO, FORMAS_PAGAMENTO, TRIAGEM, erroDoCampo, validar } from '../public/formularios.js';
import { config, senhaAceitavel, situacao } from './config.js';
import { sql } from './banco.js';
import { enviarCadastro } from './email.js';
import { alternarForma, destinatarios, formasAtivas, incluirDestinatario, removerDestinatario } from './ajustes.js';
import { criarUsuario, editarUsuario, listarUsuarios, pedirSenhaNova, removerUsuario, trocarSenha, usarLink, usuarioDoLogin } from './usuarios.js';
import { avisoVerdadeiro, criarLink, pagamentoConcluido, testarSquare, urlDoAviso } from './square.js';
import { acharIdioma } from '../public/idiomas.js';
import { traducao } from './idiomas.js';
import { hash, iguais, lerCookie, normalizar, novoToken, senhaConfere } from './seguranca.js';

const COOKIE = 'sessao';
const HORAS_SESSAO = 8;
const POR_PAGINA = 20;
export const TAMANHO_MAXIMO = 200_000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const ok = (corpo, status = 200, cabecalhos = {}) => ({ status, corpo, cabecalhos });
const falha = (status, erro, extra = {}) => ({ status, corpo: { erro, ...extra }, cabecalhos: {} });

// ---------- Limite de tentativas (no banco, porque cada função da Vercel tem a própria memória) ----------
async function quantas(chave, minutos) {
  const [l] = await sql("select count(*)::int as n from tentativas where chave = $1 and em > now() - $2 * interval '1 minute'", [chave, minutos]);
  return l.n;
}
const anotar = async (...chaves) => {
  await sql('insert into tentativas (chave) select unnest($1::text[])', [chaves]);
  if (Math.random() < 0.02) await sql("delete from tentativas where em < now() - interval '1 day'");
};

// ---------- Paciente ----------
// As mensagens de erro desta parte saem em português e a tela traduz; todas precisam estar em idiomas/formularios.js.
const idiomaDo = (req) => acharIdioma(req.cabecalhos['x-idioma']).id;
const textoDeBusca = (c) => normalizar(`${c.nome} ${c.email} ${String(c.telefone).replace(/\D/g, '')}`);

async function pacienteDoToken(req) {
  const t = req.cabecalhos['x-cadastro'];
  return t ? (await sql('select * from pacientes where token_hash = $1', [hash(t)]))[0] : undefined;
}

async function criarCadastro(req) {
  if (req.corpo?.site) return ok({ token: novoToken() }, 201); // campo invisível: só robô preenche
  const { erros, limpas } = validar(CADASTRO, req.corpo?.respostas, null, traducao(idiomaDo(req)));
  if (Object.keys(erros).length) return falha(422, 'Confira os campos destacados.', { erros });
  const chave = `cadastro:${hash(req.ip)}`;
  if (await quantas(chave, 60) >= config().limiteCadastros) return falha(429, 'Muitos cadastros em pouco tempo. Tente de novo em uma hora.');
  await anotar(chave);
  const token = novoToken();
  await sql('insert into pacientes (token_hash, nome, email, telefone, busca, cadastro, idioma) values ($1, $2, $3, $4, $5, $6, $7)',
    [hash(token), limpas.nome, limpas.email, limpas.telefone, textoDeBusca(limpas), JSON.stringify(limpas), idiomaDo(req)]);
  return ok({ token }, 201);
}

async function corrigirCadastro(req, p) {
  const { erros, limpas } = validar(CADASTRO, req.corpo?.respostas, null, traducao(idiomaDo(req)));
  if (Object.keys(erros).length) return falha(422, 'Confira os campos destacados.', { erros });
  const [l] = await sql('update pacientes set nome = $2, email = $3, telefone = $4, busca = $5, cadastro = $6, idioma = $7 where id = $1 and finalizado_em is null returning id',
    [p.id, limpas.nome, limpas.email, limpas.telefone, textoDeBusca(limpas), JSON.stringify(limpas), idiomaDo(req)]);
  return l ? ok({ ok: true }) : falha(409, 'Este cadastro já foi concluído.');
}

async function finalizar(req, p) {
  const pular = req.corpo?.pular === true;
  let triagem = null;
  if (!pular) {
    const { erros, limpas } = validar(TRIAGEM, req.corpo?.respostas, null, traducao(idiomaDo(req)));
    if (Object.keys(erros).length) return falha(422, 'Confira os campos destacados.', { erros });
    triagem = limpas;
  }
  // A condição garante que só uma chamada finaliza (e manda o e-mail), mesmo com clique duplo.
  const [feito] = await sql('update pacientes set triagem = $2, triagem_pulada = $3, idioma = $4, finalizado_em = now() where id = $1 and finalizado_em is null returning *',
    [p.id, triagem && JSON.stringify(triagem), pular, idiomaDo(req)]);
  if (feito) await mandarEmail(feito);
  return ok(await situacaoDoPaciente(feito || p, true));
}

async function mandarEmail(p) {
  const foi = await enviarCadastro(p, await destinatarios());
  if (foi) await sql('update pacientes set email_enviado_em = now() where id = $1', [p.id]);
  return foi;
}

const temCartao = (ids) => FORMAS_PAGAMENTO.some((f) => f.cartao && ids.includes(f.id));

async function situacaoDoPaciente(p, finalizado = !!p.finalizado_em) {
  const formas = await formasAtivas();
  return { finalizado, pagamento: p.pagamento, pagamentoOnline: situacao().pagamento && temCartao(formas), formas };
}

async function pagar(req, p) {
  if (!p.finalizado_em) return falha(409, 'Termine o cadastro antes de pagar.');
  if (p.pagamento === 'pago') return falha(409, 'Este cadastro já está pago.');
  if (!temCartao(await formasAtivas())) return falha(409, 'O pagamento por cartão não está disponível. Fale conosco pelo WhatsApp.');
  if (p.square_link) return ok({ url: p.square_link });
  if (!situacao().pagamento) return falha(503, 'O pagamento on-line ainda não está disponível.');
  try {
    const l = await criarLink(p, idiomaDo(req));
    await sql('update pacientes set square_link = $2, square_pedido = $3 where id = $1', [p.id, l.url, l.pedido]);
    return ok({ url: l.url });
  } catch (e) {
    console.error('Falha ao criar link de pagamento:', e.message);
    return falha(502, 'Não conseguimos abrir o pagamento agora. Tente de novo em alguns minutos.');
  }
}

async function avisoDoSquare(req) {
  if (!avisoVerdadeiro(req.texto, req.cabecalhos['x-square-hmacsha256-signature'])) return falha(403, 'Assinatura inválida.');
  await registrar({ usuario: 'Square' }, null, 'avisou sobre pagamento'); // o painel mostra quando chegou o último
  const pg = pagamentoConcluido(req.corpo);
  if (pg) {
    await sql("update pacientes set pagamento = 'pago', pago_em = now(), pago_via = 'Square', square_pagamento = $2 where square_pedido = $1 and square_pagamento is null",
      [pg.pedido, pg.pagamento]);
  }
  return ok({ ok: true });
}

// ---------- Doutor ----------
const cookie = (valor, segundos) => `${COOKIE}=${valor}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${segundos}${config().siteUrl.startsWith('https:') ? '; Secure' : ''}`;

async function entrar(req) {
  const { admin } = config();
  const usuario = String(req.corpo?.usuario || '').trim().toLowerCase();
  const chaveUsuario = `login:${hash(`${req.ip}|${usuario}`)}`;
  const chaveIp = `login-ip:${hash(req.ip)}`;
  if (await quantas(chaveUsuario, 15) >= 5 || await quantas(chaveIp, 15) >= 20) return falha(429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
  const senha = String(req.corpo?.senha || '').slice(0, 200);
  const doutor = senhaAceitavel(admin) && !!(iguais(usuario, admin.usuario.toLowerCase()) & iguais(senha, admin.senha));
  let pessoa;
  if (!doutor) {
    if (!senhaAceitavel(admin) && !(await listarUsuarios()).length) return falha(503, 'O acesso do doutor ainda não foi configurado.');
    pessoa = await usuarioDoLogin(usuario);
    if (!await senhaConfere(senha, pessoa?.senha_hash)) pessoa = undefined;
  }
  if (!doutor && !pessoa) { await anotar(chaveUsuario, chaveIp); return falha(401, 'Login ou senha incorretos.'); }
  await sql('delete from tentativas where chave = $1', [chaveUsuario]);
  await sql('delete from sessoes where expira_em < now()');
  const token = novoToken();
  if (pessoa) {
    // Só grava se a senha ainda é a que foi conferida: troca no meio do caminho não deixa sessão antiga.
    await sql("insert into sessoes (token_hash, usuario, usuario_id, expira_em) select $1, usuario, id, now() + $2 * interval '1 hour' from usuarios where id = $3 and senha_hash = $4", [hash(token), HORAS_SESSAO, pessoa.id, pessoa.senha_hash]);
    return ok(quemE({ usuario: pessoa.usuario, usuario_id: pessoa.id, admin: pessoa.admin }), 200, { 'set-cookie': cookie(token, HORAS_SESSAO * 3600) });
  }
  // A sessão do doutor guarda a marca da senha: trocou a senha, as sessões antigas deixam de valer.
  await sql("insert into sessoes (token_hash, usuario, expira_em) values ($1, $2, now() + $3 * interval '1 hour')", [hash(token + admin.senha), admin.usuario, HORAS_SESSAO]);
  return ok(quemE({ usuario: admin.usuario }), 200, { 'set-cookie': cookie(token, HORAS_SESSAO * 3600) });
}

async function esqueciSenha(req) {
  const quem = String(req.corpo?.quem || '').trim().toLowerCase().slice(0, 160);
  if (!quem) return falha(422, 'Digite o e-mail do seu acesso.');
  const chaves = [`senha:${hash(quem)}`, `senha-ip:${hash(req.ip)}`];
  if (await quantas(chaves[0], 60) >= 3 || await quantas(chaves[1], 60) >= 10) return falha(429, 'Muitos pedidos. Espere uma hora ou fale com um administrador.');
  await anotar(...chaves);
  await pedirSenhaNova(quem);
  return ok({ ok: true }); // igual exista ou não: a tela não revela quem tem acesso
}

async function senhaNova(req) {
  const chave = `senha-link:${hash(req.ip)}`;
  if (await quantas(chave, 15) >= 20) return falha(429, 'Muitas tentativas. Espere 15 minutos e tente de novo.');
  const r = await usarLink(req.corpo?.token, req.corpo?.senha);
  if (r.erro) { await anotar(chave); return falha(422, r.erro); }
  await registrar({ usuario: r.usuario }, null, 'criou senha nova pelo link');
  return ok({ ok: true });
}

/** Administra quem entrou com o login da Vercel ou com um usuário marcado como administrador. */
const administra = (s) => !s.usuario_id || s.admin === true;
const quemE = (s) => ({ usuario: s.usuario, admin: administra(s) });

async function sessao(req) {
  const t = lerCookie(req.cabecalhos.cookie, COOKIE);
  if (!t) return null;
  return (await sql('select s.*, u.admin, u.nome from sessoes s left join usuarios u on u.id = s.usuario_id where expira_em > now() and ((token_hash = $1 and usuario_id is null) or (token_hash = $2 and usuario_id is not null))', [hash(t + config().admin.senha), hash(t)]))[0] || null;
}

const registrar = (s, id, acao) => sql('insert into acessos (usuario, paciente_id, acao) values ($1, $2, $3)', [s.usuario, id, acao]);

// Ordem alfabética sem diferença de acento ou maiúscula, igual em qualquer banco; vazio conta como nulo e vai para o fim.
const alfabetica = (campo) => `nullif(lower(translate(${campo}, 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ', 'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn')), '') collate "C"`;
/** Colunas que a lista sabe ordenar. Só o que está aqui entra no SQL; o texto da URL nunca entra. */
const ORDENS = {
  nome: alfabetica('nome'),
  email: alfabetica('email'),
  telefone: `nullif(regexp_replace(telefone, '\\D', '', 'g'), '') collate "C"`,
  trial: alfabetica(`translate(cadastro->>'trial', '[]"', '')`),
  condicao: alfabetica(`cadastro->>'trial_outro'`),
  situacao: `case when pagamento = 'pago' then 3 when finalizado_em is not null then 2 else 1 end`, // incompleto, pendente, pago
  inclusao: 'criado_em',
};

async function listar(req) {
  const busca = normalizar(req.query.get('busca')).slice(0, 100);
  // Telefone digitado com espaços, parênteses e traços vira só números; o resto é pesquisado palavra por palavra.
  const palavras = /^[\d\s()+.-]+$/.test(busca) ? [busca.replace(/\D/g, '')].filter(Boolean) : busca.split(' ').filter(Boolean);
  const situ = ['pago', 'pendente'].includes(req.query.get('pagamento')) ? req.query.get('pagamento') : null;
  const pagina = Math.min(Math.max(parseInt(req.query.get('pagina'), 10) || 1, 1), 10_000);
  const coluna = Object.hasOwn(ORDENS, req.query.get('ordem') || '') ? req.query.get('ordem') : null;
  const sentido = coluna && req.query.get('sentido') !== 'desc' ? 'asc' : 'desc'; // sem pedido, os mais novos primeiro
  const linhas = await sql(`select id, nome, email, telefone, cadastro->'trial' as trial, cadastro->>'trial_outro' as condicao, criado_em, finalizado_em, email_enviado_em, pagamento, count(*) over()::int as total
    from pacientes where busca like all($1::text[]) and ($2::text is null or pagamento = $2) order by ${ORDENS[coluna || 'inclusao']} ${sentido} nulls last, criado_em desc, id limit $3 offset $4`,
  [palavras.map((p) => `%${p.replace(/[\\%_]/g, '\\$&')}%`), situ, POR_PAGINA, (pagina - 1) * POR_PAGINA]);
  const total = linhas[0]?.total || 0;
  return ok({ pacientes: linhas.map(({ total: _, ...l }) => l), total, pagina, paginas: Math.ceil(total / POR_PAGINA) });
}

async function abrir(s, id) {
  const [p] = await sql(`select id, nome, email, telefone, cadastro, triagem, triagem_pulada, idioma, criado_em, finalizado_em, email_enviado_em, pagamento, pago_em, pago_via
    from pacientes where id = $1`, [id]);
  if (!p) return falha(404, 'Paciente não encontrado.');
  await registrar(s, id, 'abriu');
  return ok(p);
}

async function marcarPagamento(req, s, id) {
  const novo = req.corpo?.pagamento;
  if (!['pago', 'pendente'].includes(novo)) return falha(422, 'Situação inválida.');
  const [p] = await sql(`update pacientes set pagamento = $2::text, pago_em = case when $2::text = 'pago' then now() end, pago_via = case when $2::text = 'pago' then $3 end
    where id = $1 returning pagamento, pago_em, pago_via`, [id, novo, s.usuario_id ? `Marcado por ${s.nome}` : 'Marcado pelo doutor']);
  if (!p) return falha(404, 'Paciente não encontrado.');
  await registrar(s, id, `marcou ${novo}`);
  return ok(p);
}

async function reenviar(s, id) {
  const [p] = await sql('select * from pacientes where id = $1 and finalizado_em is not null', [id]);
  if (!p) return falha(404, 'Cadastro não encontrado ou ainda não concluído.');
  await registrar(s, id, 'reenviou e-mail');
  return await mandarEmail(p) ? ok({ ok: true }) : falha(502, 'O e-mail não saiu. Confira a configuração do envio.');
}

// Configurações do painel. O e-mail vai no corpo, nunca no endereço, para não ficar em log.
const configuracoes = async () => ({ emails: await destinatarios(), formas: await formasAtivas(), usuarios: await listarUsuarios(), square: await situacaoDoSquare() });
/** Só diz se cada chave existe; o valor nunca sai do servidor. */
async function situacaoDoSquare() {
  const { token, local, chaveWebhook, url } = config().square;
  const [ultimo] = await sql("select em from acessos where usuario = 'Square' order by id desc limit 1");
  return { SQUARE_ACCESS_TOKEN: !!token, SQUARE_LOCATION_ID: !!local, SQUARE_WEBHOOK_KEY: !!chaveWebhook, teste: url.includes('sandbox'), endereco: urlDoAviso(), ultimoAviso: ultimo?.em || null };
}
const emailDoCorpo = (req) => String(req.corpo?.email || '').trim().toLowerCase();

async function incluirEmail(req, s) {
  const email = emailDoCorpo(req);
  const erro = erroDoCampo({ tipo: 'email', obrigatorio: true }, email);
  if (erro) return falha(422, erro);
  const problema = await incluirDestinatario(email);
  if (problema) return falha(409, problema);
  await registrar(s, null, `incluiu o destinatário ${email}`);
  return ok(await configuracoes(), 201);
}

async function removerEmail(req, s) {
  const email = emailDoCorpo(req);
  const problema = await removerDestinatario(email);
  if (problema) return falha(409, problema);
  await registrar(s, null, `removeu o destinatário ${email}`);
  return ok(await configuracoes());
}

async function novoUsuario(req, s) {
  const r = await criarUsuario(req.corpo || {});
  if (r.erro) return falha(422, r.erro);
  await registrar(s, null, `criou o usuário ${r.usuario}`);
  return ok(await configuracoes(), 201);
}

const MUDANCAS = {
  'PUT ': { fazer: editarUsuario, registro: 'editou o usuário' },
  'PUT /senha': { fazer: (id, corpo) => trocarSenha(id, corpo.senha), registro: 'trocou a senha de' },
  'DELETE ': { fazer: removerUsuario, registro: 'excluiu o usuário' },
};
async function mudarUsuario(req, s, id, { fazer, registro }) {
  const corpo = req.corpo || {};
  // Ninguém se tranca para fora sem querer: excluir ou rebaixar o próprio acesso fica para outro administrador.
  if (s.usuario_id === id && (fazer === removerUsuario || (fazer === editarUsuario && corpo.admin !== true))) return falha(409, 'Você não pode excluir nem tirar de administrador o seu próprio acesso. Peça a outro administrador.');
  const r = await fazer(id, corpo);
  if (r.erro) return falha(422, r.erro);
  if (!r.usuario) return falha(404, 'Usuário não encontrado.');
  await registrar(s, null, `${registro} ${r.usuario}`);
  return ok(await configuracoes());
}

async function mudarForma(req, s) {
  const { id, ativa } = req.corpo || {};
  if (!FORMAS_PAGAMENTO.some((f) => f.id === id) || typeof ativa !== 'boolean') return falha(422, 'Forma de pagamento inválida.');
  const problema = await alternarForma(id, ativa);
  if (problema) return falha(409, problema);
  await registrar(s, null, `${ativa ? 'ligou' : 'desligou'} a forma de pagamento ${id}`);
  return ok(await configuracoes());
}

async function saude() {
  let banco = true;
  let para;
  try { para = await destinatarios(); } catch (e) { banco = false; console.error('Banco indisponível:', e.message); }
  return ok({ ok: banco, banco, ...situacao(para) }, banco ? 200 : 503);
}

// ---------- Rotas ----------
const COM_PACIENTE = { 'GET /api/cadastro': async (req, p) => ok(await situacaoDoPaciente(p)), 'PUT /api/cadastro': corrigirCadastro, 'PUT /api/triagem': finalizar, 'POST /api/pagamento': pagar };

async function rotear(req) {
  const rota = `${req.metodo} ${req.caminho}`;
  if (rota === 'GET /api/saude') return saude();
  if (rota === 'GET /api/pagamentos') return ok({ formas: await formasAtivas() });
  if (rota === 'POST /api/cadastro') return criarCadastro(req);
  if (rota === 'POST /api/square/aviso') return avisoDoSquare(req);
  if (COM_PACIENTE[rota]) {
    const p = await pacienteDoToken(req);
    return p ? COM_PACIENTE[rota](req, p) : falha(404, 'Cadastro não encontrado. Comece de novo.');
  }
  if (rota === 'POST /api/doutor/entrar') return entrar(req);
  if (rota === 'POST /api/doutor/esqueci') return esqueciSenha(req);
  if (rota === 'POST /api/doutor/senha') return senhaNova(req);
  if (req.caminho.startsWith('/api/doutor/')) {
    const s = await sessao(req);
    if (!s) return falha(401, 'Entre para continuar.');
    if (rota === 'GET /api/doutor/eu') return ok(quemE(s));
    if (rota === 'POST /api/doutor/sair') { await sql('delete from sessoes where token_hash = $1', [s.token_hash]); return ok({ ok: true }, 200, { 'set-cookie': cookie('', 0) }); }
    if (rota === 'GET /api/doutor/pacientes') return listar(req);
    const [, id, acao = ''] = req.caminho.match(/^\/api\/doutor\/pacientes\/([^/]+)(\/[a-z]+)?$/) || [];
    if (id && UUID.test(id)) {
      if (req.metodo === 'GET' && !acao) return abrir(s, id);
      if (req.metodo === 'POST' && acao === '/email') return reenviar(s, id);
    }
    // Daqui para baixo, só administrador.
    if (!administra(s)) return falha(403, 'Só um administrador pode fazer isso.');
    if (id && UUID.test(id) && req.metodo === 'PUT' && acao === '/pagamento') return marcarPagamento(req, s, id);
    if (rota === 'GET /api/doutor/configuracoes') return ok(await configuracoes());
    if (rota === 'POST /api/doutor/square') return ok(await testarSquare());
    if (rota === 'POST /api/doutor/emails') return incluirEmail(req, s);
    if (rota === 'DELETE /api/doutor/emails') return removerEmail(req, s);
    if (rota === 'PUT /api/doutor/pagamentos') return mudarForma(req, s);
    if (rota === 'POST /api/doutor/usuarios') return novoUsuario(req, s);
    const [, usuarioId, parte = ''] = req.caminho.match(/^\/api\/doutor\/usuarios\/([^/]+)(\/senha)?$/) || [];
    const mudanca = MUDANCAS[`${req.metodo} ${parte}`];
    if (mudanca && UUID.test(usuarioId || '')) return mudarUsuario(req, s, usuarioId.toLowerCase(), mudanca);
  }
  return falha(404, 'Endereço não encontrado.');
}

/** Entrada: { metodo, caminho, query: URLSearchParams, cabecalhos, texto, ip }. Saída: { status, corpo, cabecalhos }. */
export async function tratar(pedido) {
  const req = { ...pedido, corpo: undefined };
  let r;
  try {
    if (req.texto) {
      if (!String(req.cabecalhos['content-type'] || '').startsWith('application/json')) return falha(415, 'Envie os dados em JSON.');
      try { req.corpo = JSON.parse(req.texto); } catch { return falha(400, 'Dados inválidos.'); }
    }
    r = await rotear(req);
  } catch (e) {
    console.error('Erro na API:', req.metodo, req.caminho, e.message); // sem o corpo: tem dado de saúde
    r = e.semBanco ? falha(503, 'O sistema ainda está sendo configurado. Fale conosco pelo WhatsApp.') : falha(500, 'Algo deu errado do nosso lado. Tente de novo em instantes.');
  }
  r.cabecalhos = { 'cache-control': 'no-store', ...r.cabecalhos };
  return r;
}
