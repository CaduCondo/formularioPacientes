import { CADASTRO, TRIAGEM, resumo } from '/formularios.js';
import { api, el } from '/tela.js';

const tela = document.getElementById('tela');
const sair = document.getElementById('sair');
const dataHora = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

sair.addEventListener('click', async () => { await api('POST', '/doutor/sair'); telaEntrar(); });

/** Chama a API da área; sessão vencida volta para o login. */
async function chamar(metodo, caminho, corpo) {
  const r = await api(metodo, `/doutor${caminho}`, corpo);
  if (r.status === 401) telaEntrar('Sua sessão terminou. Entre de novo.');
  return r;
}

function telaEntrar(recado = '') {
  sair.hidden = true;
  const aviso = el('div', { role: 'alert' }, recado && el('p', { classe: 'aviso' }, recado));
  const usuario = el('input', { id: 'usuario', name: 'usuario', autocomplete: 'username', autocapitalize: 'none', required: true });
  const senha = el('input', { id: 'senha', name: 'senha', type: 'password', autocomplete: 'current-password', required: true });
  const botao = el('button', { classe: 'botao', type: 'submit' }, 'Entrar');
  async function entrar(e) {
    e.preventDefault();
    botao.disabled = true;
    const r = await api('POST', '/doutor/entrar', { usuario: usuario.value, senha: senha.value });
    botao.disabled = false;
    if (r.ok) return telaPacientes();
    aviso.replaceChildren(el('p', { classe: 'aviso' }, r.dados.erro));
    senha.value = ''; senha.focus();
  }
  tela.className = 'entrar';
  tela.replaceChildren(el('form', { classe: 'papel', onsubmit: entrar },
    el('h1', {}, 'Área do doutor'), el('p', { classe: 'explica' }, 'Acesso restrito aos cadastros dos pacientes.'), aviso,
    el('div', { classe: 'campos' },
      el('div', { classe: 'campo' }, el('label', { for: 'usuario' }, 'Usuário'), usuario),
      el('div', { classe: 'campo' }, el('label', { for: 'senha' }, 'Senha'), senha)),
    el('div', { classe: 'navegar' }, botao)));
  usuario.focus();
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
    el('div', { classe: 'barra' }, recado, marcar, p.finalizado_em && reenviar, el('button', { classe: 'botao claro pequeno', type: 'button', onclick: () => window.print() }, 'Imprimir')),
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
  tela.replaceChildren(el('div', { classe: 'painel-topo' }, el('h1', {}, 'Pacientes'), contagem), el('div', { classe: 'filtros' }, busca, filtro), lista, paginas);
  carregar();
}

const eu = await api('GET', '/doutor/eu');
if (eu.ok) telaPacientes(); else telaEntrar(eu.status === 401 ? '' : eu.dados.erro);
