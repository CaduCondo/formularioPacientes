import { CADASTRO, FORMAS_PAGAMENTO, TRIAGEM, resumo } from '/formularios.js';
import { api, el } from '/tela.js';

const tela = document.getElementById('tela');
const sair = document.getElementById('sair');
let admin = false; // quem entrou é administrador? A API também confere.
const dataHora = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

sair.addEventListener('click', async () => { await api('POST', '/doutor/sair'); telaEntrar(); });

/** Chama a API da área; sessão vencida volta para o login. */
async function chamar(metodo, caminho, corpo) {
  const r = await api(metodo, `/doutor${caminho}`, corpo);
  if (r.status === 401) telaEntrar('Sua sessão terminou. Entre de novo.');
  return r;
}

function telaEntrar(recado = '', bom = false) {
  sair.hidden = true;
  const aviso = el('div', { role: 'alert' }, recado && el('p', { classe: bom ? 'feito' : 'aviso' }, recado));
  const usuario = el('input', { id: 'usuario', name: 'usuario', autocomplete: 'username', autocapitalize: 'none', required: true });
  const senha = el('input', { id: 'senha', name: 'senha', type: 'password', autocomplete: 'current-password', required: true });
  const botao = el('button', { classe: 'botao', type: 'submit' }, 'Entrar');
  async function entrar(e) {
    e.preventDefault();
    botao.disabled = true;
    const r = await api('POST', '/doutor/entrar', { usuario: usuario.value, senha: senha.value });
    botao.disabled = false;
    if (r.ok) { admin = r.dados.admin; return telaPacientes(); }
    aviso.replaceChildren(el('p', { classe: 'aviso' }, r.dados.erro));
    senha.value = ''; senha.focus();
  }
  tela.className = 'entrar';
  tela.replaceChildren(el('form', { classe: 'papel', onsubmit: entrar },
    el('h1', {}, 'Área do doutor'), el('p', { classe: 'explica' }, 'Acesso restrito aos cadastros dos pacientes.'), aviso,
    el('div', { classe: 'campos' },
      el('div', { classe: 'campo' }, el('label', { for: 'usuario' }, 'Usuário'), usuario),
      el('div', { classe: 'campo' }, el('label', { for: 'senha' }, 'Senha'), senha)),
    el('div', { classe: 'navegar' }, el('button', { classe: 'botao claro', type: 'button', onclick: telaEsqueci }, 'Esqueci minha senha'), botao)));
  usuario.focus();
}

/** Tela de um campo só, usada para pedir o link e para criar a senha nova. */
function telaSenha({ titulo, explica, campo, rotulo, botao: texto, enviar, voltar = true }) {
  sair.hidden = true;
  const aviso = el('div', { role: 'alert' });
  const botao = el('button', { classe: 'botao', type: 'submit' }, texto);
  tela.className = 'entrar';
  tela.replaceChildren(el('form', { classe: 'papel', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    botao.disabled = true;
    const r = await enviar(campo.value);
    botao.disabled = false;
    if (r && !r.ok) { aviso.replaceChildren(el('p', { classe: 'aviso' }, r.dados.erro)); campo.focus(); }
  } },
  el('h1', {}, titulo), el('p', { classe: 'explica' }, explica), aviso,
  el('div', { classe: 'campos' }, el('div', { classe: 'campo' }, el('label', { for: campo.id }, rotulo), campo)),
  el('div', { classe: 'navegar' }, voltar && el('button', { classe: 'botao claro', type: 'button', onclick: () => telaEntrar() }, 'Voltar'), botao)));
  campo.focus();
}

function telaEsqueci() {
  telaSenha({
    titulo: 'Esqueci minha senha', explica: 'Digite seu usuário ou o e-mail do seu acesso. Mandamos um link para você criar uma senha nova.',
    campo: el('input', { id: 'quem', autocomplete: 'username', autocapitalize: 'none', maxlength: 160 }), rotulo: 'Usuário ou e-mail', botao: 'Enviar link',
    enviar: async (quem) => {
      const r = await api('POST', '/doutor/esqueci', { quem });
      if (r.ok) telaEntrar('Se esse acesso existir e tiver e-mail, o link chega em alguns minutos e vale por 1 hora. Se não chegar, fale com um administrador.', true);
      return r;
    },
  });
}

function telaSenhaNova(token) {
  telaSenha({
    titulo: 'Criar senha nova', explica: 'Depois de salvar, entre com o seu usuário e a senha nova.',
    campo: el('input', { id: 'senha-nova', type: 'password', autocomplete: 'new-password', maxlength: 200 }), rotulo: 'Senha nova (12 caracteres ou mais)', botao: 'Salvar senha', voltar: false,
    enviar: async (senha) => {
      const r = await api('POST', '/doutor/senha', { token, senha });
      if (r.ok) telaEntrar('Senha criada. Entre com ela.', true);
      return r;
    },
  });
}

const selo = (p) => (p.pagamento === 'pago' ? el('span', { classe: 'selo pago' }, 'Pago')
  : p.finalizado_em ? el('span', { classe: 'selo' }, 'Pagamento pendente') : el('span', { classe: 'selo incompleto' }, 'Cadastro incompleto'));

function seta() {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: '#55607a', 'stroke-width': 2, 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', 'M6 9l6 6 6-6'); s.append(p);
  return s;
}

const formulario = (titulo, form, r) => el('div', { classe: 'bloco' }, el('h2', {}, titulo),
  resumo(form, r).map((s) => [el('h3', {}, s.titulo), el('dl', { classe: 'respostas' },
    s.itens.map((i) => el('div', {}, el('dt', {}, i.rotulo), el('dd', { classe: i.texto ? '' : 'nada' }, i.texto || 'Não respondido'))))]));

function detalhes(p, atualizarSelo) {
  const recado = el('p', { role: 'status' });
  const estado = () => (p.pagamento === 'pago' ? `Pago em ${dataHora(p.pago_em)} (${p.pago_via}).` : p.finalizado_em ? `Concluído em ${dataHora(p.finalizado_em)}.` : `Começou em ${dataHora(p.criado_em)} e ainda não terminou.`);
  recado.textContent = estado();
  const marcar = el('button', { classe: 'botao claro pequeno', type: 'button', onclick: async () => {
    marcar.disabled = true;
    const r = await chamar('PUT', `/pacientes/${p.id}/pagamento`, { pagamento: p.pagamento === 'pago' ? 'pendente' : 'pago' });
    marcar.disabled = false;
    if (r.ok) { Object.assign(p, r.dados); atualizarSelo(p); }
    recado.textContent = r.ok ? estado() : r.dados.erro;
    rotular();
  } });
  const rotular = () => { marcar.textContent = p.pagamento === 'pago' ? 'Voltar para pendente' : 'Marcar como pago'; };
  rotular();
  const reenviar = el('button', { classe: 'botao claro pequeno', type: 'button', onclick: async () => {
    reenviar.disabled = true;
    const r = await chamar('POST', `/pacientes/${p.id}/email`);
    reenviar.disabled = false;
    recado.textContent = r.ok ? 'E-mail enviado.' : r.dados.erro;
  } }, p.email_enviado_em ? 'Reenviar e-mail' : 'Enviar e-mail');
  return [
    el('div', { classe: 'barra' }, recado, admin && marcar, p.finalizado_em && reenviar, el('button', { classe: 'botao claro pequeno', type: 'button', onclick: () => window.print() }, 'Imprimir')),
    formulario(`Formulário 1: ${CADASTRO.titulo}`, CADASTRO, p.cadastro),
    p.triagem ? formulario(`Formulário 2: ${TRIAGEM.titulo}`, TRIAGEM, p.triagem)
      : el('div', { classe: 'bloco' }, el('h2', {}, `Formulário 2: ${TRIAGEM.titulo}`), el('p', {}, p.triagem_pulada ? 'O paciente informou que não se aplica.' : 'Ainda não preenchido.')),
  ];
}

function item(p) {
  const id = `p-${p.id}`;
  const area = el('div', { classe: 'expandido', id, hidden: true });
  const situacao = el('span', {}, selo(p));
  const botao = el('button', { classe: 'linha', type: 'button', 'aria-expanded': 'false', 'aria-controls': id, onclick: async () => {
    const abrir = area.hidden;
    area.hidden = !abrir;
    botao.setAttribute('aria-expanded', String(abrir));
    if (!abrir) return;
    if (!area.hasChildNodes()) area.textContent = 'Carregando...';
    const r = await chamar('GET', `/pacientes/${p.id}`);
    if (r.ok) area.replaceChildren(...detalhes(r.dados, (novo) => situacao.replaceChildren(selo(novo))));
    else area.replaceChildren(el('p', { classe: 'aviso' }, r.dados.erro));
  } },
  el('span', {}, el('strong', {}, p.nome), el('small', {}, `${(p.interesse || []).join(', ')}. ${dataHora(p.criado_em)}`)),
  el('span', { classe: 'contatos' }, el('small', {}, p.email), el('small', {}, p.telefone)),
  situacao, seta());
  return el('li', {}, botao, area);
}

function telaPacientes() {
  sair.hidden = false;
  const lista = el('ul', { classe: 'lista', 'aria-label': 'Pacientes' });
  const contagem = el('p', { role: 'status' });
  const paginas = el('div', { classe: 'paginas' });
  const busca = el('input', { type: 'search', id: 'busca', placeholder: 'Nome, e-mail ou telefone', 'aria-label': 'Pesquisar paciente', autocomplete: 'off' });
  const filtro = el('select', { 'aria-label': 'Filtrar por pagamento' }, [['', 'Todos os pagamentos'], ['pago', 'Pagos'], ['pendente', 'Pendentes']].map(([v, t]) => el('option', { value: v }, t)));
  let pedido = 0;
  async function carregar(pagina = 1) {
    const meu = ++pedido; // resposta atrasada de uma busca antiga não pode cobrir a nova
    const r = await chamar('GET', `/pacientes?${new URLSearchParams({ busca: busca.value, pagamento: filtro.value, pagina })}`);
    if (meu !== pedido || r.status === 401) return;
    if (!r.ok) { lista.replaceChildren(el('li', { classe: 'vazio' }, r.dados.erro)); contagem.textContent = ''; return; }
    const { pacientes, total, paginas: n } = r.dados;
    contagem.textContent = total === 1 ? '1 paciente' : `${total} pacientes`;
    lista.replaceChildren(...(pacientes.length ? pacientes.map(item)
      : [el('li', { classe: 'vazio' }, busca.value || filtro.value ? 'Nenhum paciente encontrado. Tente outro nome ou limpe os filtros.' : 'Os pacientes aparecem aqui assim que se cadastrarem.')]));
    paginas.replaceChildren(...(n > 1 ? [
      el('button', { classe: 'botao claro pequeno', type: 'button', disabled: pagina <= 1, onclick: () => carregar(pagina - 1) }, 'Anterior'),
      `Página ${pagina} de ${n}`,
      el('button', { classe: 'botao claro pequeno', type: 'button', disabled: pagina >= n, onclick: () => carregar(pagina + 1) }, 'Próxima')] : []));
  }
  let espera;
  busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(carregar, 250); });
  filtro.addEventListener('change', () => carregar());
  tela.className = 'painel';
  tela.replaceChildren(el('div', { classe: 'painel-topo' }, el('h1', {}, 'Pacientes'), contagem, admin && el('button', { classe: 'botao claro pequeno', type: 'button', onclick: telaConfiguracoes }, 'Configurações')), el('div', { classe: 'filtros' }, busca, filtro), lista, paginas);
  carregar();
}

async function telaConfiguracoes() {
  const r = await chamar('GET', '/configuracoes');
  if (r.status === 401) return;
  const recado = el('div', { role: 'alert' });
  const avisar = (texto) => recado.replaceChildren(...(texto ? [el('p', { classe: 'aviso' }, texto)] : []));
  const feito = el('p', { role: 'status', classe: 'feito' });

  const lista = el('ul', { classe: 'emails', 'aria-label': 'E-mails que recebem os cadastros' });
  const campo = el('input', { id: 'novo-email', type: 'email', maxlength: 160, autocomplete: 'off', required: true });
  const incluir = el('button', { classe: 'botao', type: 'submit' }, 'Incluir');
  function pintarEmails(emails) {
    lista.replaceChildren(...(emails.length ? emails.map((email) => el('li', {}, el('span', {}, email),
      el('button', { classe: 'botao claro pequeno', type: 'button', 'aria-label': `Remover ${email}`, onclick: async (e) => {
        e.target.disabled = true;
        const x = await chamar('DELETE', '/emails', { email });
        avisar(x.ok ? '' : x.dados.erro); feito.textContent = x.ok ? `${email} saiu da lista.` : '';
        if (x.ok) { pintarEmails(x.dados.emails); campo.focus(); } else e.target.disabled = false;
      } }, 'Remover')))
      : [el('li', { classe: 'vazio' }, 'Nenhum e-mail ainda. Sem destinatário, os cadastros ficam só no painel.')]));
  }
  async function incluirEmail(e) {
    e.preventDefault();
    incluir.disabled = true;
    const x = await chamar('POST', '/emails', { email: campo.value });
    incluir.disabled = false;
    avisar(x.ok ? '' : x.dados.erro); feito.textContent = x.ok ? 'E-mail incluído.' : '';
    if (x.ok) { pintarEmails(x.dados.emails); campo.value = ''; }
    campo.focus();
  }

  const chave = (f, ativas) => {
    const caixa = el('input', { type: 'checkbox', role: 'switch', checked: ativas.includes(f.id), onchange: async () => {
      caixa.disabled = true;
      const x = await chamar('PUT', '/pagamentos', { id: f.id, ativa: caixa.checked });
      caixa.disabled = false;
      if (!x.ok) caixa.checked = !caixa.checked;
      avisar(x.ok ? '' : x.dados.erro); feito.textContent = x.ok ? `${f.nome}: ${caixa.checked ? 'aparece' : 'não aparece mais'} para o paciente.` : '';
      caixa.focus();
    } });
    return el('label', { classe: 'chave' }, el('span', {}, f.nome), caixa);
  };

  // ---------- Usuários ----------
  const campoTexto = (id, rotulo, extra = {}) => {
    const c = el('input', { id, required: true, autocomplete: 'off', autocapitalize: 'none', maxlength: 80, ...extra });
    return [c, el('div', { classe: 'campo' }, el('label', { for: id }, rotulo), c)];
  };
  const [nome, dNome] = campoTexto('u-nome', 'Nome', { autocapitalize: 'words' });
  const [login, dLogin] = campoTexto('u-usuario', 'Usuário para entrar', { maxlength: 40 });
  const [senha, dSenha] = campoTexto('u-senha', 'Senha (12 caracteres ou mais)', { type: 'password', autocomplete: 'new-password', maxlength: 200 });
  const [email, dEmail] = campoTexto('u-email', 'E-mail da pessoa', { type: 'email', maxlength: 160 });
  const tipo = el('select', { id: 'u-tipo' }, el('option', { value: '' }, 'Só cadastros'), el('option', { value: 'admin' }, 'Administrador'));
  const dTipo = el('div', { classe: 'campo' }, el('label', { for: 'u-tipo' }, 'Tipo de acesso'), tipo);
  const criar = el('button', { classe: 'botao', type: 'submit' }, 'Criar acesso');
  const pessoas = el('ul', { classe: 'emails', 'aria-label': 'Usuários do painel' });
  /** Chama, mostra o resultado e devolve se deu certo. */
  async function mudar(metodo, caminho, corpo, sucesso) {
    const x = await chamar(metodo, caminho, corpo);
    avisar(x.ok ? '' : x.dados.erro); feito.textContent = x.ok ? sucesso : '';
    if (x.ok) pintarPessoas(x.dados.usuarios);
    return x.ok;
  }
  function pintarPessoas(usuarios) {
    pessoas.replaceChildren(...(usuarios.length ? usuarios.map((u) => {
      const trocar = el('button', { classe: 'botao claro pequeno', type: 'button', 'aria-label': `Trocar senha de ${u.nome}`, onclick: () => { trocar.replaceWith(formulario); nova.focus(); } }, 'Trocar senha');
      const nova = el('input', { type: 'password', autocomplete: 'new-password', maxlength: 200, 'aria-label': `Nova senha de ${u.nome}`, placeholder: 'Nova senha' });
      const formulario = el('form', { classe: 'nova-senha', novalidate: true, onsubmit: (e) => { e.preventDefault(); mudar('PUT', `/usuarios/${u.id}`, { senha: nova.value }, `Senha de ${u.nome} trocada.`); } },
        nova, el('button', { classe: 'botao pequeno', type: 'submit' }, 'Salvar'));
      return el('li', {}, el('span', { classe: 'pessoa' }, el('strong', {}, u.nome), el('small', {}, [u.usuario, u.email || 'sem e-mail', u.admin && 'administrador'].filter(Boolean).join(', '))), trocar,
        el('button', { classe: 'botao claro pequeno', type: 'button', 'aria-label': `Remover ${u.nome}`, onclick: () => mudar('DELETE', `/usuarios/${u.id}`, undefined, `${u.nome} não entra mais no painel.`) }, 'Remover'));
    }) : [el('li', { classe: 'vazio' }, 'Por enquanto, só o acesso principal entra no painel.')]));
  }
  async function criarAcesso(e) {
    e.preventDefault();
    criar.disabled = true;
    if (await mudar('POST', '/usuarios', { nome: nome.value, usuario: login.value, email: email.value, senha: senha.value, admin: tipo.value === 'admin' }, `Acesso de ${nome.value.trim()} criado.`)) for (const c of [nome, login, email, senha, tipo]) c.value = '';
    criar.disabled = false;
  }

  tela.className = 'painel';
  tela.replaceChildren(
    el('div', { classe: 'painel-topo' }, el('h1', { tabindex: '-1' }, 'Configurações'), el('button', { classe: 'botao claro pequeno', type: 'button', onclick: telaPacientes }, 'Voltar para pacientes')),
    el('div', { classe: 'avisos' }, recado, feito),
    ...(!r.ok ? [] : [
      el('section', { classe: 'bloco' }, el('h2', {}, 'Quem recebe os cadastros'),
        el('p', { classe: 'explica' }, 'Cada cadastro concluído vai para todos desta lista, com as respostas de saúde. Inclua só quem pode ver esses dados.'),
        el('form', { classe: 'incluir', novalidate: true, onsubmit: incluirEmail }, el('label', { for: 'novo-email' }, 'Enviar e-mail para'), campo, incluir), lista),
      el('section', { classe: 'bloco' }, el('h2', {}, 'Quem entra no painel'),
        el('p', { classe: 'explica' }, 'Quem tem acesso só aos cadastros, como a secretária, pesquisa, lê, imprime e reenvia o e-mail. Administrador também marca pagamento e abre estas configurações. O e-mail serve para a pessoa criar uma senha nova quando esquecer.'),
        el('form', { classe: 'novo-usuario', novalidate: true, onsubmit: criarAcesso }, dNome, dLogin, dEmail, dSenha, dTipo, criar), pessoas),
      el('section', { classe: 'bloco' }, el('h2', {}, 'Formas de pagamento'),
        el('p', { classe: 'explica' }, 'As ligadas aparecem na página inicial, nos termos e no fim do cadastro. O botão de pagar com cartão some quando crédito e débito estão desligados.'),
        el('div', { classe: 'chaves' }, FORMAS_PAGAMENTO.map((f) => chave(f, r.dados.formas))))]));
  if (r.ok) { pintarEmails(r.dados.emails); pintarPessoas(r.dados.usuarios); } else avisar(r.dados.erro);
  tela.querySelector('h1').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

const link = window.location.hash.match(/^#senha=([\w-]+)$/)?.[1];
if (link) {
  window.history.replaceState(null, '', window.location.pathname); // o link não fica no histórico
  telaSenhaNova(link);
} else {
  const eu = await api('GET', '/doutor/eu');
  if (eu.ok) { admin = eu.dados.admin; telaPacientes(); } else telaEntrar(eu.status === 401 ? '' : eu.dados.erro);
}
