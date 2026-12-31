import { formatarCpf } from '/cpf.js';
import { CADASTRO, FORMAS_PAGAMENTO, TRIAGEM, resumo } from '/formularios.js';
import { acharIdioma } from '/idiomas.js';
import { api, el } from '/tela.js';

const tela = document.getElementById('tela');
const sair = document.getElementById('sair');
let admin = false; // quem entrou é administrador? A API também confere.
const dia = (d) => new Date(d).toLocaleDateString('pt-BR');
const dataHora = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

sair.addEventListener('click', async () => { await api('POST', '/doutor/sair'); telaEntrar(); });

/** Chama a API da área; sessão vencida volta para o login. */
async function chamar(metodo, caminho, corpo) {
  const r = await api(metodo, `/doutor${caminho}`, corpo);
  if (r.status === 401) document.querySelector('dialog')?.close();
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
      el('div', { classe: 'campo' }, el('label', { for: 'usuario' }, 'E-mail ou usuário'), usuario),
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
    titulo: 'Esqueci minha senha', explica: 'Digite o e-mail do seu acesso. Mandamos um link para você criar uma senha nova.',
    campo: el('input', { id: 'quem', autocomplete: 'username', autocapitalize: 'none', maxlength: 160 }), rotulo: 'E-mail', botao: 'Enviar link',
    enviar: async (quem) => {
      const r = await api('POST', '/doutor/esqueci', { quem });
      if (r.ok) telaEntrar('Se esse acesso existir e tiver e-mail, o link chega em alguns minutos e vale por 1 hora. Se não chegar, fale com um administrador.', true);
      return r;
    },
  });
}

function telaSenhaNova(token) {
  telaSenha({
    titulo: 'Criar senha nova', explica: 'Depois de salvar, entre com o seu e-mail e a senha nova.',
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

function icone(desenho) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', desenho); s.append(p);
  return s;
}
const lixeira = () => icone('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5');

const formulario = (titulo, form, r) => el('div', { classe: 'bloco' }, el('h2', {}, titulo),
  resumo(form, r).map((s) => [el('h3', {}, s.titulo), el('dl', { classe: 'respostas' },
    s.itens.map((i) => el('div', {}, el('dt', {}, i.rotulo), el('dd', { classe: i.texto ? '' : 'nada' }, i.texto || 'Não respondido'))))]));

function detalhes(p, atualizarSelo) {
  const recado = el('p', { role: 'status' });
  const situacao = () => (p.pagamento === 'pago' ? `Pago em ${dataHora(p.pago_em)} (${p.pago_via}).` : p.finalizado_em ? `Concluído em ${dataHora(p.finalizado_em)}.` : `Começou em ${dataHora(p.criado_em)} e ainda não terminou.`);
  const estado = () => `${situacao()} Idioma do paciente: ${acharIdioma(p.idioma).painel}.`;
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

const COLUNAS = ['Nome', 'E-mail', 'WhatsApp', 'Inclusão no seguinte trial', 'Qual condição?', 'Status/pagamento', 'Data de inclusão'];
// Nome de cada coluna na API, na mesma sequência, e como o campo do celular descreve os dois sentidos.
const ORDENS = ['nome', 'email', 'telefone', 'trial', 'condicao', 'situacao', 'inclusao'];
const SENTIDOS = { telefone: ['crescente', 'decrescente'], situacao: ['incompletos primeiro', 'pagos primeiro'], inclusao: ['mais antigos primeiro', 'mais novos primeiro'] };
// Os papéis (role) vão escritos porque no celular o CSS muda as tabelas para cartões.
const cabecalho = (colunas) => el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, colunas.map((t) => el('th', { role: 'columnheader', scope: 'col' }, t))));

function item(p) {
  const situacao = el('td', { role: 'cell' }, selo(p));
  const nome = el('button', { classe: 'abrir', type: 'button', 'aria-haspopup': 'dialog' }, p.nome);
  const celula = (i, texto) => el('td', { role: 'cell', 'data-rotulo': COLUNAS[i].replace(/([^?])$/, '$1:'), classe: texto ? undefined : 'sem' }, texto || 'Não se aplica');
  return el('tr', { role: 'row', classe: 'clicavel', onclick: (e) => {
    if (!e.target.closest('button') && String(window.getSelection())) return; // só copiando o texto
    janela(p, (novo) => situacao.replaceChildren(selo(novo)));
  } }, el('td', { role: 'cell' }, nome), celula(1, p.email), celula(2, p.telefone), celula(3, (p.trial || []).join(', ')), celula(4, p.condicao), situacao, celula(6, dia(p.criado_em)));
}

/** Dados e botões de um paciente, em uma janela por cima da lista. Esc, "Fechar" e o clique fora fecham. */
async function janela(p, atualizarSelo) {
  const corpo = el('div', { classe: 'expandido' }, 'Carregando...');
  const caixa = el('dialog', { classe: 'janela', 'aria-labelledby': 'janela-titulo', onclose: () => caixa.remove(), onclick: (e) => { if (e.target === caixa) caixa.close(); } },
    el('div', { classe: 'janela-topo' }, el('h2', { id: 'janela-titulo' }, p.nome), el('button', { classe: 'botao claro pequeno', type: 'button', onclick: () => caixa.close() }, 'Fechar')), corpo);
  document.body.append(caixa);
  caixa.showModal();
  const r = await chamar('GET', `/pacientes/${p.id}`);
  corpo.replaceChildren(...(r.ok ? detalhes(r.dados, atualizarSelo) : [el('p', { classe: 'aviso', role: 'alert' }, r.dados.erro)]));
}

function telaPacientes() {
  sair.hidden = false;
  const lista = el('tbody', { role: 'rowgroup' });
  let ordem = 'inclusao', sentido = 'desc'; // como a lista abre: os mais novos primeiro
  const topo = cabecalho(COLUNAS.map((t, i) => el('button', { classe: 'ordenar', type: 'button', onclick: () => ordenar(ORDENS[i], ordem === ORDENS[i] && sentido === 'asc' ? 'desc' : 'asc') }, t)));
  // No celular os cabeçalhos somem (a tabela vira cartões); este campo faz o mesmo papel.
  const ordenacao = el('select', { classe: 'ordenacao', 'aria-label': 'Ordenar por', onchange: () => ordenar(...ordenacao.value.split(' ')) },
    COLUNAS.map((t, i) => ['asc', 'desc'].map((s, n) => el('option', { value: `${ORDENS[i]} ${s}` }, `${t.replace('?', '')}: ${(SENTIDOS[ORDENS[i]] || ['A a Z', 'Z a A'])[n]}`))));
  function mostrarOrdem() {
    topo.querySelectorAll('th').forEach((th, i) => (ORDENS[i] === ordem ? th.setAttribute('aria-sort', sentido === 'asc' ? 'ascending' : 'descending') : th.removeAttribute('aria-sort')));
    ordenacao.value = `${ordem} ${sentido}`;
  }
  function ordenar(coluna, novoSentido) { ordem = coluna; sentido = novoSentido; mostrarOrdem(); carregar(); }
  mostrarOrdem();
  const tabela = el('table', { classe: 'tabela pacientes', role: 'table', 'aria-label': 'Pacientes' }, topo, lista);
  const semLinhas = (texto) => el('tr', { role: 'row' }, el('td', { role: 'cell', colspan: COLUNAS.length, classe: 'vazio' }, texto));
  const contagem = el('p', { role: 'status' });
  const paginas = el('div', { classe: 'paginas' });
  const busca = el('input', { type: 'search', id: 'busca', placeholder: 'Nome, e-mail ou telefone', 'aria-label': 'Pesquisar paciente', autocomplete: 'off' });
  const filtro = el('select', { 'aria-label': 'Filtrar por pagamento' }, [['', 'Todos os pagamentos'], ['pago', 'Pagos'], ['pendente', 'Pendentes']].map(([v, t]) => el('option', { value: v }, t)));
  let pedido = 0;
  async function carregar(pagina = 1) {
    const meu = ++pedido; // resposta atrasada de uma busca antiga não pode cobrir a nova
    const r = await chamar('GET', `/pacientes?${new URLSearchParams({ busca: busca.value, pagamento: filtro.value, ordem, sentido, pagina })}`);
    if (meu !== pedido || r.status === 401) return;
    if (!r.ok) { lista.replaceChildren(semLinhas(r.dados.erro)); contagem.textContent = ''; return; }
    const { pacientes, total, paginas: n } = r.dados;
    contagem.textContent = total === 1 ? '1 paciente' : `${total} pacientes`;
    lista.replaceChildren(...(pacientes.length ? pacientes.map(item)
      : [semLinhas(busca.value || filtro.value ? 'Nenhum paciente encontrado. Tente outro nome ou limpe os filtros.' : 'Os pacientes aparecem aqui assim que se cadastrarem.')]));
    paginas.replaceChildren(...(n > 1 ? [
      el('button', { classe: 'botao claro pequeno', type: 'button', disabled: pagina <= 1, onclick: () => carregar(pagina - 1) }, 'Anterior'),
      `Página ${pagina} de ${n}`,
      el('button', { classe: 'botao claro pequeno', type: 'button', disabled: pagina >= n, onclick: () => carregar(pagina + 1) }, 'Próxima')] : []));
  }
  let espera;
  busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(carregar, 250); });
  filtro.addEventListener('change', () => carregar());
  tela.className = 'painel';
  tela.replaceChildren(el('div', { classe: 'painel-topo' }, el('h1', {}, 'Pacientes'), contagem, admin && el('button', { classe: 'botao claro pequeno', type: 'button', onclick: telaConfiguracoes }, 'Configurações')), el('div', { classe: 'filtros' }, busca, filtro, ordenacao), tabela, paginas);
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
    const c = el('input', { id, required: true, autocomplete: 'off', autocapitalize: 'none', maxlength: 160, ...extra });
    return [c, el('div', { classe: 'campo' }, el('label', { for: id }, rotulo), c)];
  };
  const campoSenha = (id, rotulo) => campoTexto(id, rotulo, { type: 'password', autocomplete: 'new-password', maxlength: 200 });
  /** Os campos do cadastro de uma pessoa: os mesmos para criar e para editar. */
  function fichaDaPessoa(id, u = {}) {
    const [nome, dNome] = campoTexto(`${id}-nome`, 'Nome', { autocapitalize: 'words', maxlength: 80, value: u.nome || '' });
    const [cpf, dCpf] = campoTexto(`${id}-cpf`, 'CPF', { inputmode: 'numeric', maxlength: 14, value: formatarCpf(u.cpf), onchange: () => { cpf.value = formatarCpf(cpf.value); } });
    const [email, dEmail] = campoTexto(`${id}-email`, 'E-mail (login)', { type: 'email', value: u.email || '' });
    const tipo = el('select', { id: `${id}-tipo` }, el('option', { value: '' }, 'Só cadastros'), el('option', { value: 'admin' }, 'Administrador'));
    tipo.value = u.admin ? 'admin' : '';
    return {
      campos: [dNome, dCpf, dEmail, el('div', { classe: 'campo' }, el('label', { for: tipo.id }, 'Tipo de acesso'), tipo)],
      valores: () => ({ nome: nome.value, cpf: cpf.value, email: email.value, admin: tipo.value === 'admin' }),
      limpar: () => { for (const c of [nome, cpf, email, tipo]) c.value = ''; },
      foco: () => nome.focus(),
    };
  }
  const ficha = fichaDaPessoa('u');
  const [senha, dSenha] = campoSenha('u-senha', 'Senha (12 caracteres ou mais)');
  const criar = el('button', { classe: 'botao', type: 'submit' }, 'Criar acesso');
  const dica = el('p', { classe: 'explica' }, 'Selecione uma linha para editar o cadastro.');
  const corpo = el('tbody', { role: 'rowgroup' });
  const tabela = el('table', { classe: 'tabela', role: 'table', 'aria-labelledby': 'usuarios-titulo' },
    cabecalho(['Nome', 'E-mail/login', 'Tipo de acesso', 'Ações']), corpo);

  /** Chama, mostra o resultado e devolve se deu certo. */
  async function mudar(metodo, caminho, dados, sucesso) {
    const x = await chamar(metodo, caminho, dados);
    avisar(x.ok ? '' : x.dados.erro); feito.textContent = x.ok ? sucesso : '';
    if (x.ok) pintarUsuarios(x.dados.usuarios);
    return x.ok;
  }
  let fechar = () => {}; // fecha o que estiver aberto embaixo de uma linha: só um por vez
  function linhaDoUsuario(u) {
    const abrirFicha = el('button', { classe: 'abrir', type: 'button', id: `abrir-${u.id}`, 'aria-expanded': 'false', 'aria-label': `${u.nome}: editar cadastro` }, u.nome);
    const linha = el('tr', { role: 'row', classe: 'clicavel', onclick: (e) => {
      const botao = e.target.closest('button');
      if ((botao && botao !== abrirFicha) || (!botao && String(window.getSelection()))) return; // outro botão, ou só copiando o texto
      abrir('editar');
    } },
    el('td', { role: 'cell' }, abrirFicha),
    el('td', { role: 'cell' }, u.email || `${u.usuario} (sem e-mail)`),
    el('td', { role: 'cell' }, u.admin ? 'Administrador' : 'Só cadastros'),
    el('td', { role: 'cell' }, el('div', { classe: 'acoes-usuario' },
      el('button', { classe: 'botao claro pequeno', type: 'button', 'aria-label': `Trocar senha de ${u.nome}`, onclick: () => abrir('senha') }, 'Trocar senha'),
      el('button', { classe: 'botao claro pequeno lixeira', type: 'button', 'aria-label': `Excluir ${u.nome}`, title: 'Excluir', onclick: () => abrir('excluir') }, lixeira()))));

    let aberta = '';
    function abrir(qual) {
      const mesma = aberta === qual;
      fechar();
      if (mesma) return;
      avisar(''); feito.textContent = '';
      const { conteudo, texto, botao, enviar, foco } = partes[qual]();
      const confirmar = el('button', { classe: 'botao pequeno', type: 'submit' }, botao);
      const extra = el('tr', { role: 'row', classe: 'edicao' }, el('td', { role: 'cell', colspan: 4 }, el('form', { novalidate: true, 'aria-label': texto, onsubmit: async (e) => {
        e.preventDefault();
        confirmar.disabled = true;
        const deuCerto = await enviar();
        confirmar.disabled = false;
        if (deuCerto) (document.getElementById(`abrir-${u.id}`) || document.getElementById('usuarios-titulo'))?.focus({ preventScroll: true });
      } }, conteudo, el('div', { classe: 'botoes' }, confirmar,
        el('button', { classe: 'botao claro pequeno', type: 'button', onclick: () => { fechar(); abrirFicha.focus(); } }, 'Cancelar')))));
      linha.after(extra);
      aberta = qual;
      linha.classList.add('aberta');
      abrirFicha.setAttribute('aria-expanded', String(qual === 'editar'));
      fechar = () => { extra.remove(); aberta = ''; linha.classList.remove('aberta'); abrirFicha.setAttribute('aria-expanded', 'false'); fechar = () => {}; };
      (foco || (() => confirmar.focus()))();
    }
    const partes = {
      editar() {
        const f = fichaDaPessoa(`e-${u.id}`, u);
        return { conteudo: el('div', { classe: 'novo-usuario' }, f.campos), texto: `Cadastro de ${u.nome}`, botao: 'Salvar', foco: f.foco,
          enviar: () => mudar('PUT', `/usuarios/${u.id}`, f.valores(), 'Cadastro salvo.') };
      },
      senha() {
        const [nova, dNova] = campoSenha(`s-${u.id}`, 'Nova senha (12 caracteres ou mais)');
        return { conteudo: el('div', { classe: 'novo-usuario' }, dNova), texto: `Nova senha de ${u.nome}`, botao: 'Salvar senha', foco: () => nova.focus(),
          enviar: () => mudar('PUT', `/usuarios/${u.id}/senha`, { senha: nova.value }, `Senha de ${u.nome} trocada.`) };
      },
      excluir: () => ({ conteudo: el('p', {}, `Excluir o acesso de ${u.nome}? A pessoa sai do painel na hora e não entra mais.`), texto: `Excluir ${u.nome}`, botao: 'Sim, excluir',
        enviar: () => mudar('DELETE', `/usuarios/${u.id}`, undefined, `${u.nome} não entra mais no painel.`) }),
    };
    return linha;
  }
  function pintarUsuarios(usuarios) {
    fechar();
    dica.hidden = !usuarios.length;
    corpo.replaceChildren(...(usuarios.length ? usuarios.map(linhaDoUsuario)
      : [el('tr', { role: 'row' }, el('td', { role: 'cell', colspan: 4, classe: 'vazio' }, 'Por enquanto, só o acesso principal entra no painel.'))]));
  }
  async function criarAcesso(e) {
    e.preventDefault();
    criar.disabled = true;
    const dados = ficha.valores();
    if (await mudar('POST', '/usuarios', { ...dados, senha: senha.value }, `Acesso de ${dados.nome.trim()} criado.`)) { ficha.limpar(); senha.value = ''; }
    criar.disabled = false;
  }

  // ---------- Square ----------
  function blocoDoSquare(q) {
    const chaves = ['SQUARE_ACCESS_TOKEN', 'SQUARE_LOCATION_ID', 'SQUARE_WEBHOOK_KEY'];
    const falta = chaves.filter((c) => !q[c]);
    const testar = el('button', { classe: 'botao claro pequeno', type: 'button', onclick: async () => {
      testar.disabled = true;
      const x = await chamar('POST', '/square');
      testar.disabled = false;
      const bom = x.ok && x.dados.ok;
      const texto = x.ok ? x.dados.mensagem : x.dados.erro;
      avisar(bom ? '' : texto); feito.textContent = bom ? texto : '';
    } }, 'Testar as chaves');
    return el('section', { classe: 'bloco' }, el('h2', {}, 'Pagamento com cartão pelo Square'),
      el('p', { classe: 'explica' }, falta.length ? 'Falta ligar. As chaves são coladas na Vercel, nunca aqui. Enquanto isso, o paciente combina o pagamento pelo WhatsApp.' : 'Ligado. Cada paciente recebe um link próprio, e o pagamento muda o status para pago.'),
      q.teste && el('p', { classe: 'aviso' }, 'O Square está em modo de teste (Sandbox): nenhum pagamento é de verdade.'),
      el('ul', { classe: 'emails', 'aria-label': 'Chaves do Square' }, chaves.map((c) => el('li', {}, el('span', {}, c.split('_').flatMap((x, i) => (i ? ['_', el('wbr'), x] : [x]))), el('span', { classe: `selo${q[c] ? ' pago' : ''}` }, q[c] ? 'Configurada' : 'Falta')))),
      el('p', { classe: 'explica' }, 'Endereço para o aviso de pagamento (Webhook): ', el('strong', { classe: 'endereco' }, q.endereco)),
      el('p', { classe: 'explica' }, q.ultimoAviso ? `Último aviso recebido do Square em ${dataHora(q.ultimoAviso)}.` : 'Nenhum aviso recebido do Square ainda.'),
      el('div', { classe: 'botoes' }, testar));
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
        el('p', { classe: 'explica' }, 'Cada pessoa entra com o e-mail e a senha. Quem tem acesso só aos cadastros, como a secretária, pesquisa, lê, imprime e reenvia o e-mail. Administrador também marca pagamento e abre estas configurações.'),
        el('form', { classe: 'novo-usuario', novalidate: true, onsubmit: criarAcesso }, ficha.campos, dSenha, criar),
        el('h3', { id: 'usuarios-titulo', tabindex: '-1' }, 'Usuários cadastrados'), dica, tabela),
      el('section', { classe: 'bloco' }, el('h2', {}, 'Formas de pagamento'),
        el('p', { classe: 'explica' }, 'As ligadas aparecem na página inicial, nos termos e no fim do cadastro. O botão de pagar com cartão some quando crédito e débito estão desligados.'),
        el('div', { classe: 'chaves' }, FORMAS_PAGAMENTO.map((f) => chave(f, r.dados.formas)))),
      blocoDoSquare(r.dados.square)]));
  if (r.ok) { pintarEmails(r.dados.emails); pintarUsuarios(r.dados.usuarios); } else avisar(r.dados.erro);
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
