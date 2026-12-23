import { CADASTRO, FORMAS_PAGAMENTO, TRIAGEM, LESAO_MEDULAR, VALOR_CONSULTORIA, aproveitarCadastro, camposVisiveis, fraseDasFormas, pesEPolegadas, secoesVisiveis, validar } from '/formularios.js';
import { api, el } from '/tela.js';

const ficha = document.getElementById('ficha');
const WHATSAPP = 'https://wa.me/13212768186';

// O rascunho vive só nesta aba (sessionStorage): some ao fechar, bom para computador compartilhado.
const inicial = () => ({ token: '', fase: 'cadastro', passo: 0, cadastro: {}, triagem: null });
let estado = inicial();
try { estado = { ...estado, ...JSON.parse(sessionStorage.getItem('cadastro') || '{}') }; } catch { /* rascunho ilegível: começa do zero */ }
const guardar = () => { try { sessionStorage.setItem('cadastro', JSON.stringify(estado)); } catch { /* navegador sem armazenamento */ } };
const chamar = (metodo, caminho, corpo) => api(metodo, caminho, corpo, estado.token ? { 'x-cadastro': estado.token } : {});

function irPara(fase, passo = 0) { Object.assign(estado, { fase, passo }); guardar(); desenhar(); }

// ---------- Campos ----------
function campo(c, r, erros, redesenhar) {
  const id = `c-${c.id}`;
  const erro = erros[c.id];
  const grupo = ['unica', 'multipla', 'aceites', 'escala'].includes(c.tipo);
  const descreve = [c.ajuda && `${id}-ajuda`, erro && `${id}-erro`].filter(Boolean).join(' ') || undefined;
  const mudou = (v) => { r[c.id] = v; guardar(); };
  const comuns = { id, name: c.id, 'aria-describedby': descreve, 'aria-invalid': erro ? 'true' : undefined, 'aria-required': c.obrigatorio ? 'true' : undefined, autocomplete: c.auto || 'off' };
  const entrada = (extra) => el('input', { ...comuns, value: r[c.id] || '', oninput: (e) => mudou(e.target.value), ...extra });
  let corpo;

  if (c.tipo === 'longo') corpo = el('textarea', { ...comuns, maxlength: 2000, value: r[c.id] || '', oninput: (e) => mudou(e.target.value) });
  else if (c.tipo === 'lista') {
    corpo = el('select', { ...comuns, onchange: (e) => mudou(e.target.value) }, el('option', { value: '' }, 'Escolha'), c.opcoes.map((o) => el('option', { value: o }, o)));
    corpo.value = r[c.id] || '';
  } else if (grupo) {
    const varios = ['multipla', 'aceites'].includes(c.tipo);
    const opcoes = c.tipo === 'escala' ? Array.from({ length: c.max - c.min + 1 }, (_, i) => String(c.min + i)) : c.opcoes;
    const marcadas = () => (Array.isArray(r[c.id]) ? r[c.id] : []);
    const caixas = opcoes.map((o, i) => el('label', { classe: 'opcao' }, el('input', {
      type: varios ? 'checkbox' : 'radio', name: c.id, id: `${id}-${i}`, value: o, checked: varios ? marcadas().includes(o) : r[c.id] === o,
      onchange: (e) => {
        if (varios) {
          let v = e.target.checked ? [...marcadas(), o] : marcadas().filter((x) => x !== o);
          if (e.target.checked && c.exclusiva) v = o === c.exclusiva ? [o] : v.filter((x) => x !== c.exclusiva);
          mudou(opcoes.filter((x) => v.includes(x)));
        } else mudou(o);
        redesenhar(e.target.id);
      },
    }), el('span', {}, o)));
    corpo = [el('div', { classe: `opcoes${varios ? ' coluna' : ''}${c.tipo === 'escala' ? ' escala' : ''}` }, caixas)];
    if (c.tipo === 'escala') corpo.push(el('div', { classe: 'extremos' }, el('span', {}, 'Nenhum impacto'), el('span', {}, 'Impacto máximo')));
  } else {
    const tipos = { email: { type: 'email' }, tel: { type: 'tel' }, data: { type: 'date', min: '1900-01-01', max: new Date().toISOString().slice(0, 10) }, ano: { inputmode: 'numeric', maxlength: 4 }, numero: { inputmode: 'decimal', maxlength: 6 } };
    corpo = entrada(tipos[c.tipo] || { type: 'text', maxlength: c.max || 2000 });
    if (c.unidades) {
      const u = el('select', { name: `${c.id}_unidade`, 'aria-label': `Unidade de ${c.rotulo.toLowerCase()}`, onchange: (e) => { r[`${c.id}_unidade`] = e.target.value; guardar(); } }, c.unidades.map((x) => el('option', { value: x }, x)));
      u.value = r[`${c.id}_unidade`] || c.unidades[0];
      corpo = el('div', { classe: 'com-unidade' }, corpo, u);
    }
    if (c.id === 'altura') {
      const conv = el('p', { classe: 'ajuda', 'aria-live': 'polite' });
      const mostrar = () => { const n = Number(String(r.altura || '').replace(',', '.')); conv.textContent = n >= c.min && n <= c.max ? `Equivale a ${pesEPolegadas(n)}.` : ''; };
      corpo.addEventListener('input', mostrar); mostrar();
      corpo = [corpo, conv];
    }
  }

  const rotulo = [c.rotulo, c.obrigatorio && el('span', { classe: 'obrigatorio' }, ' *')];
  return el(grupo ? 'fieldset' : 'div', { classe: `campo${c.meia ? ' meia' : ''}${erro ? ' com-erro' : ''}`, 'data-campo': c.id, 'aria-describedby': grupo ? descreve : undefined },
    grupo ? el('legend', {}, rotulo) : el('label', { for: id }, rotulo),
    c.ajuda && el('p', { classe: 'ajuda', id: `${id}-ajuda` }, c.ajuda),
    corpo,
    c.detalhe && r[c.id]?.length > 0 && el('input', { classe: 'detalhe', name: `${c.id}_detalhe`, id: `${id}-detalhe`, maxlength: 1000, placeholder: 'Quer explicar melhor? (opcional)', 'aria-label': `Detalhes: ${c.rotulo}`, autocomplete: 'off', value: r[`${c.id}_detalhe`] || '', oninput: (e) => { r[`${c.id}_detalhe`] = e.target.value; guardar(); } }),
    erro && el('p', { classe: 'erro', id: `${id}-erro` }, erro));
}

// Se a consulta falhar, os termos citam todas as formas.
const formasDoSite = api('GET', '/pagamentos').then((r) => (r.ok ? r.dados.formas : FORMAS_PAGAMENTO.map((f) => f.id)));
function formasNosTermos() {
  const s = el('span', {}, fraseDasFormas(FORMAS_PAGAMENTO.map((f) => f.id)));
  formasDoSite.then((ids) => { s.textContent = fraseDasFormas(ids); });
  return s;
}

const termos = () => el('div', { classe: 'termos' },
  el('h2', {}, 'Descrição do serviço'),
  el('p', {}, 'O serviço de consultoria em ensaios clínicos (Clinical Trial Consulting Service) oferecido pela Brain Leap Consulting LLC tem como objetivo conectar pacientes a centros de pesquisa clínica, identificando oportunidades de participação em estudos científicos relacionados à sua condição de saúde.'),
  el('h2', {}, 'O que está incluído'),
  el('ul', {},
    el('li', {}, 'Atendimento inicial: avaliação do perfil clínico do paciente, do histórico da doença e das informações relevantes para identificar potenciais ensaios clínicos.'),
    el('li', {}, 'Busca personalizada: pesquisa de ensaios clínicos com recrutamento ativo, direcionada à patologia e às características clínicas de cada paciente.'),
    el('li', {}, 'Cadastro e encaminhamento: auxílio no cadastramento do paciente junto aos centros de pesquisa e às plataformas de recrutamento.')),
  el('h2', {}, 'Condições de participação nos ensaios clínicos'),
  el('p', {}, 'A contratação deste serviço e o cadastramento do paciente não garantem sua convocação, elegibilidade ou inclusão em qualquer ensaio clínico.'),
  el('p', {}, 'A seleção dos participantes é de responsabilidade exclusiva das instituições de pesquisa e dos pesquisadores responsáveis por cada estudo, de acordo com os critérios de inclusão e exclusão de seus protocolos.'),
  el('p', {}, 'A Brain Leap Consulting LLC atua como prestadora de serviços de consultoria, não possuindo poder decisório sobre a seleção dos participantes nem garantindo acesso a tratamentos experimentais ou resultados terapêuticos.'),
  el('h2', {}, 'Investimento e formas de pagamento'),
  el('p', {}, `O valor total do serviço, incluindo o atendimento inicial, a busca personalizada e o cadastramento do paciente, é de ${VALOR_CONSULTORIA} (trezentos e vinte dólares americanos) pelo período de 3 meses. O pagamento pode ser feito por `, formasNosTermos(), '.'),
  el('p', {}, 'O valor refere-se exclusivamente à consultoria, e não à participação em ensaios clínicos, e independe de eventual aprovação, convocação ou inclusão do paciente em qualquer estudo.'),
  el('p', {}, el('a', { href: '/privacidade', target: '_blank' }, 'Ler a política de privacidade')));

// ---------- Telas ----------
function mostrar(...conteudo) { ficha.replaceChildren(...conteudo); }
function focarTitulo() { ficha.querySelector('h1')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
const titulo = (t) => el('h1', { tabindex: '-1' }, t);

function telaFormulario(form, numero) {
  const r = estado[form.id];
  let erros = {};
  let aviso = '';
  const total = () => secoesVisiveis(form, r).length;

  async function continuar(e) {
    e.preventDefault();
    const secoes = secoesVisiveis(form, r);
    const secao = secoes[estado.passo];
    erros = validar(form, r, [secao]).erros;
    aviso = '';
    if (Object.keys(erros).length) return pintar(true);
    if (estado.passo < secoes.length - 1) return irPara(form.id, estado.passo + 1);
    const b = ficha.querySelector('button[type=submit]');
    b.disabled = true; b.textContent = 'Enviando...';
    const resposta = form === CADASTRO ? await salvarCadastro() : await chamar('PUT', '/triagem', { respostas: r });
    if (resposta.ok) return form === CADASTRO ? irPara('intervalo') : concluir();
    if (resposta.status === 409) return concluir(); // já tinha sido concluído
    if (resposta.status === 404 && estado.token) { estado.token = ''; guardar(); if (form === CADASTRO) return continuar(e); }
    erros = resposta.dados.erros || {};
    aviso = resposta.dados.erro;
    const comErro = secoes.findIndex((s) => s.campos.some((c) => erros[c.id]));
    if (comErro >= 0) estado.passo = comErro;
    pintar(true);
  }

  async function salvarCadastro() {
    if (estado.token) return chamar('PUT', '/cadastro', { respostas: r });
    const resposta = await chamar('POST', '/cadastro', { respostas: r, site: ficha.querySelector('[name=site]')?.value });
    if (resposta.ok) { estado.token = resposta.dados.token; guardar(); }
    return resposta;
  }

  function pintar(irAoErro = false, foco = '') {
    estado.passo = Math.min(estado.passo, total() - 1);
    const secao = secoesVisiveis(form, r)[estado.passo];
    const ultimo = estado.passo === total() - 1;
    const onde = `Formulário ${numero} de 2: ${form.titulo}. Etapa ${estado.passo + 1} de ${total()}`;
    mostrar(
      el('div', { classe: 'andamento' }, el('p', {}, onde), el('progress', { max: total(), value: estado.passo + 1, 'aria-label': onde })),
      el('form', { classe: 'papel', novalidate: true, onsubmit: continuar },
        titulo(secao.titulo),
        secao.intima && el('p', { classe: 'explica' }, 'Estas perguntas são íntimas e opcionais. Responda só o que se sentir à vontade.'),
        secao.id === 'dor' && r.dor === 'Sim' && el('p', { classe: 'explica' }, 'Nas perguntas de 0 a 6, 0 é nenhum impacto e 6 é o impacto máximo.'),
        secao.termos && termos(),
        el('div', { classe: 'campos' }, camposVisiveis(secao, r).map((c) => campo(c, r, erros, (id) => pintar(false, id)))),
        form === CADASTRO && el('label', { classe: 'isca', 'aria-hidden': 'true' }, 'Não preencha', el('input', { name: 'site', tabindex: '-1', autocomplete: 'off' })),
        aviso && el('p', { classe: 'aviso', role: 'alert' }, aviso),
        el('div', { classe: 'navegar' },
          (estado.passo > 0 || form === TRIAGEM) && el('button', { classe: 'botao claro', type: 'button', onclick: () => (estado.passo > 0 ? irPara(form.id, estado.passo - 1) : irPara('intervalo')) }, 'Voltar'),
          el('button', { classe: 'botao', type: 'submit' }, ultimo ? (form === CADASTRO ? 'Salvar e continuar' : 'Enviar respostas') : 'Continuar'))));
    if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
    if (irAoErro) {
      const alvo = ficha.querySelector('.com-erro');
      alvo?.scrollIntoView({ block: 'center' });
      alvo?.querySelector('input, select, textarea')?.focus({ preventScroll: true });
    }
  }
  pintar();
}

function telaIntervalo() {
  const precisa = (estado.cadastro.trial || []).includes(LESAO_MEDULAR);
  const aviso = el('div', { role: 'alert' });
  const preencher = () => { estado.triagem ||= aproveitarCadastro(estado.cadastro); irPara('triagem'); };
  async function terminar(e) {
    e.target.disabled = true;
    const r = await chamar('PUT', '/triagem', { pular: true });
    if (r.ok) return concluir();
    e.target.disabled = false;
    aviso.replaceChildren(el('p', { classe: 'aviso' }, r.dados.erro));
  }
  mostrar(el('div', { classe: 'papel' },
    titulo('Cadastro inicial salvo'),
    el('p', { classe: 'explica' }, precisa
      ? 'Falta o segundo formulário: a pré-triagem de pessoas com lesão medular interessadas em pesquisas. São perguntas sobre a lesão, a sensibilidade, a dor e a rotina.'
      : 'O segundo formulário é uma pré-triagem para pessoas com lesão medular. Se não é o seu caso, termine aqui.'),
    el('p', { classe: 'explica' }, 'As respostas não garantem elegibilidade, e o preenchimento não envia dados à Universidade de Miami.'),
    aviso,
    el('div', { classe: 'acoes' }, precisa
      ? el('button', { classe: 'botao', type: 'button', onclick: preencher }, 'Preencher a pré-triagem')
      : [el('button', { classe: 'botao', type: 'button', onclick: terminar }, 'Terminar cadastro'), el('button', { classe: 'botao claro', type: 'button', onclick: preencher }, 'Tenho lesão medular, quero preencher')],
    el('button', { classe: 'botao claro', type: 'button', onclick: () => irPara('cadastro', 1) }, 'Corrigir meus dados'))));
}

/** Terminou: apaga as respostas do navegador e fica só a chave para acompanhar o pagamento. */
function concluir() { estado = { ...inicial(), token: estado.token, fase: 'fim' }; guardar(); desenhar(); }

async function telaFim(tentativa = 0) {
  const r = await chamar('GET', '/cadastro');
  if (r.status === 404) { estado = inicial(); guardar(); return desenhar(); }
  const pago = r.dados.pagamento === 'pago';
  const online = r.dados.pagamentoOnline;
  const combinar = fraseDasFormas((r.dados.formas || []).filter((id) => !online || !FORMAS_PAGAMENTO.find((f) => f.id === id)?.cartao));
  const comoPagar = `Três meses de consultoria. ${online ? 'O cartão é pago na página segura do Square.' : ''}${combinar && (online ? ` Para ${combinar}, fale conosco.` : `Fale conosco pelo WhatsApp para combinar o pagamento por ${combinar}.`)}`;
  const aviso = el('div', { role: 'alert' });
  async function pagar(e) {
    e.target.disabled = true;
    const p = await chamar('POST', '/pagamento');
    if (p.ok) { window.location.href = p.dados.url; return; }
    e.target.disabled = false;
    aviso.replaceChildren(el('p', { classe: 'aviso' }, p.dados.erro));
  }
  const conversar = (classe, texto) => el('a', { classe, href: WHATSAPP, target: '_blank', rel: 'noopener' }, texto);
  mostrar(el('div', { classe: 'papel' },
    titulo('Cadastro concluído'),
    el('p', { classe: 'explica' }, 'Recebemos suas respostas. O próximo passo é a avaliação inicial via Zoom, que combinaremos com você pelo telefone ou e-mail informado.'),
    !r.ok ? el('p', { classe: 'aviso', role: 'alert' }, r.dados.erro) : el('div', { classe: 'pagar' },
      el('h2', {}, pago ? 'Pagamento confirmado' : 'Pagamento da consultoria'),
      pago ? el('p', {}, 'Recebemos seu pagamento. Obrigado!') : [
        el('p', { classe: 'preco' }, 'US$ 320'),
        el('p', {}, comoPagar),
        aviso,
        el('div', { classe: 'acoes' }, r.dados.pagamentoOnline && el('button', { classe: 'botao', type: 'button', onclick: pagar }, 'Pagar com cartão'),
          conversar(`botao${r.dados.pagamentoOnline ? ' claro' : ''}`, 'Falar no WhatsApp'))]),
    el('div', { classe: 'navegar' }, el('a', { classe: 'botao claro', href: '/' }, 'Voltar ao início'),
      el('button', { classe: 'botao claro', type: 'button', onclick: () => { estado = inicial(); guardar(); desenhar(); } }, 'Cadastrar outra pessoa'))));
  if (tentativa === 0) focarTitulo();
  // Quem volta do Square pode chegar antes do aviso de pagamento: confere mais algumas vezes, cada vez mais devagar.
  if (r.ok && !pago && r.dados.pagamentoOnline && tentativa < 6) setTimeout(() => { if (estado.fase === 'fim' && !aviso.hasChildNodes()) telaFim(tentativa + 1); }, 3000 * 2 ** tentativa);
}

function desenhar() {
  if (estado.fase === 'fim') return telaFim();
  if (estado.fase === 'intervalo' && estado.token) telaIntervalo();
  else if (estado.fase === 'triagem' && estado.token && estado.triagem) telaFormulario(TRIAGEM, 2);
  else { if (estado.fase !== 'cadastro') Object.assign(estado, { fase: 'cadastro', passo: 0 }); telaFormulario(CADASTRO, 1); }
  focarTitulo();
}
desenhar();
