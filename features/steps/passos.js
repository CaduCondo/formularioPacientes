import { expect } from '@playwright/test';
import { createBdd, test as base } from 'playwright-bdd';
import { CADASTRO, TRIAGEM, secoesVisiveis } from '../../public/formularios.js';
import { formatarData } from '../../public/formatos.js';
import { emPortugues } from '../../public/idiomas.js';
import { assinaturaSquare } from '../../src/seguranca.js';
import { CHAVE_WEBHOOK, SENHA, cadastro, cpfInventado, triagem } from '../../test/massa.js';

const FALSOS = `http://localhost:${Number(process.env.TEST_PORT || 3100) + 1}`;

export const test = base.extend({
  // Memória do cenário. Cada paciente tem nome próprio, para os cenários rodarem ao mesmo tempo.
  ctx: async ({ page }, use, info) => {
    const erros = [];
    page.on('pageerror', (e) => erros.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
    const marca = `${info.workerIndex}x${Math.random().toString(36).slice(2, 8).replace(/\d/g, 'k')}`;
    await use({ erros, nome: `José Conceição ${marca}`, email: `${marca}@exemplo.com` });
  },
});
const { Given, When, Then } = createBdd(test);
const botao = (page, nome) => page.getByRole('button', { name: nome, exact: true });
const etapa = (page, nome) => expect(page.getByRole('heading', { level: 1, name: nome, exact: true })).toBeVisible();

// ---------- API ----------
When('eu consulto a saúde do sistema', async ({ request, ctx }) => { ctx.r = await request.get('/api/saude'); });
Then('a resposta é 200 e o banco está ligado', async ({ ctx }) => { expect(ctx.r.status()).toBe(200); expect((await ctx.r.json()).banco).toBe(true); });
When('eu chamo {string} {string} sem login', async ({ request, ctx }, metodo, caminho) => { ctx.r = await request.fetch(caminho, { method: metodo }); });
Then('a resposta é {int}', async ({ ctx }, status) => { expect(ctx.r.status()).toBe(status); });
When('chega um aviso de pagamento sem assinatura válida', async ({ request, ctx }) => { ctx.r = await request.post('/api/square/aviso', { data: { type: 'payment.updated' }, headers: { 'x-square-hmacsha256-signature': 'falsa' } }); });
When('eu abro o endereço {string} pela API', async ({ request, ctx }, caminho) => { ctx.r = await request.get(caminho); });
Then('a página tem política de conteúdo e não aparece em buscadores', async ({ ctx }) => {
  expect(ctx.r.status()).toBe(200);
  expect(ctx.r.headers()['content-security-policy']).toContain("default-src 'none'");
  expect(ctx.r.headers()['x-robots-tag']).toContain('noindex');
});
When('eu envio um cadastro sem e-mail', async ({ request, ctx }) => { ctx.r = await request.post('/api/cadastro', { data: { respostas: cadastro({ email: '' }) } }); });
Then('a resposta é {int} e o erro está no campo {string}', async ({ ctx }, status, campo) => { expect(ctx.r.status()).toBe(status); expect(Object.keys((await ctx.r.json()).erros)).toEqual([campo]); });

// ---------- Site ----------
Given('(que )eu abro a página inicial', async ({ page, ctx }) => { ctx.erros.length = 0; await page.goto('/'); });
When('eu abro a página {string}', async ({ page }, p) => { await page.goto(p); await expect(page.locator('h1')).toBeVisible(); });
Then('vejo o serviço, as 5 etapas, os avisos, o valor {string} e o Dr. Benedito', async ({ page }, valor) => {
  await etapa(page, 'Consultoria em pesquisa clínica');
  await expect(page.locator('#etapas li')).toHaveCount(5);
  await expect(page.locator('#transparencia h3')).toHaveCount(3);
  await expect(page.locator('#investimento')).toContainText(valor);
  await expect(page.getByRole('heading', { name: 'Dr. Benedito Amorim' })).toBeVisible();
});
Then('a página não tem erros no navegador', async ({ page, ctx }) => { await page.waitForLoadState('networkidle'); expect(ctx.erros).toEqual([]); });
When('eu clico em {string}', async ({ page }, nome) => { await page.getByRole('link', { name: nome, exact: true }).first().click(); });
Then('vejo a etapa {string}', async ({ page }, nome) => { await etapa(page, nome); });
Then('não há rolagem lateral', async ({ page }) => { expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); });

// ---------- Cadastro ----------
/** `t` traduz os rótulos das opções quando a tela está em outro idioma; a massa fica sempre em português. */
export async function preencher(page, secao, r, t = emPortugues, ordem = 'dma') {
  for (const c of secao.campos) {
    const v = r[c.id];
    if (v === undefined) continue;
    const campo = page.locator(`[data-campo="${c.id}"]`);
    if (['unica', 'multipla', 'aceites', 'escala'].includes(c.tipo)) for (const o of [v].flat()) await campo.getByLabel(t(o), { exact: true }).check();
    else if (c.tipo === 'lista') await campo.locator('select').selectOption(v);
    else if (c.tipo === 'data') await campo.locator('input').pressSequentially(formatarData(v, ordem).replaceAll('/', '')); // só os números: as barras entram sozinhas
    else await campo.locator('input, textarea').first().fill(v);
  }
}
Given('que eu abro o cadastro', async ({ page }) => { await page.goto('/cadastro'); await etapa(page, 'Termos do serviço'); });
When('eu aceito os termos', async ({ page }) => { await preencher(page, CADASTRO.secoes[0], cadastro()); await botao(page, 'Continuar').click(); await etapa(page, 'Dados do paciente'); });
When('eu preencho meus dados', async ({ page, ctx }) => {
  await preencher(page, CADASTRO.secoes[1], cadastro({ nome: ctx.nome, email: ctx.email }));
  await botao(page, 'Continuar').click();
  await etapa(page, 'Pesquisa de interesse');
});
When('eu escolho o trial {string}', async ({ page }, trial) => { await page.getByLabel(trial, { exact: true }).check(); await botao(page, 'Salvar e continuar').click(); await etapa(page, 'Cadastro inicial salvo'); });
When('eu começo a pré-triagem', async ({ page }) => { await botao(page, 'Preencher a pré-triagem').click(); await etapa(page, 'Dados pessoais'); });
Then('meus dados já vêm preenchidos', async ({ page, ctx }) => {
  await expect(page.getByLabel('Nome *', { exact: true })).toHaveValue('José');
  await expect(page.getByLabel('Sobrenome *')).toHaveValue(ctx.nome.replace('José ', ''));
  await expect(page.getByLabel('E-mail *')).toHaveValue(ctx.email);
  await expect(page.getByLabel('Ano de nascimento *')).toHaveValue('1980');
});
When('eu completo a pré-triagem como {string}', async ({ page, ctx }, genero) => {
  const { nome, sobrenome, email, ...r } = triagem({ genero });
  const secoes = secoesVisiveis(TRIAGEM, r);
  expect(secoes).toHaveLength(10); // 11 seções menos a de saúde sexual que não se aplica
  for (const [i, s] of secoes.entries()) {
    await etapa(page, s.titulo);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await preencher(page, s, r);
    await botao(page, i === secoes.length - 1 ? 'Enviar respostas' : 'Continuar').click();
  }
  await etapa(page, 'Cadastro concluído');
});
Then('o e-mail com minhas respostas foi enviado', async ({ request, ctx }) => {
  const emails = (await (await request.get(`${FALSOS}/recebidos`)).json()).filter((r) => r.url === '/emails' && r.corpo.reply_to === ctx.email);
  expect(emails).toHaveLength(1);
  expect(emails[0].corpo.html).toContain('Queda de bicicleta');
});
When('eu vou pagar', async ({ page }) => { await botao(page, 'Pagar com cartão').click(); });
Then('chego à página de pagamento do Square', async ({ page, ctx }) => { await page.waitForURL(/\/pagar\//); ctx.pedido = `pedido-${page.url().split('/pagar/')[1]}`; });
export async function confirmarNoSquare(request, baseURL, ctx) {
  const texto = JSON.stringify({ type: 'payment.updated', data: { object: { payment: { id: `pg-${ctx.pedido}`, order_id: ctx.pedido, status: 'COMPLETED', amount_money: { amount: 32000, currency: 'USD' } } } } });
  const r = await request.post('/api/square/aviso', { data: Buffer.from(texto), headers: { 'content-type': 'application/json', 'x-square-hmacsha256-signature': assinaturaSquare(CHAVE_WEBHOOK, `${baseURL}/api/square/aviso`, texto) } });
  expect(r.status()).toBe(200);
}
When('o Square confirma o pagamento', async ({ request, baseURL, ctx }) => { await confirmarNoSquare(request, baseURL, ctx); });
When('eu volto para o cadastro', async ({ page }) => { await page.goto('/cadastro'); });
When('eu clico no botão {string}', async ({ page }, nome) => { await botao(page, nome).click(); });
When('eu digito {string} no campo {string}', async ({ page }, texto, campo) => { await page.getByLabel(`${campo} *`, { exact: true }).fill(texto); });
When('eu recarrego a página', async ({ page }) => { await page.waitForLoadState('networkidle'); await page.reload(); });
Then('o campo {string} tem {string}', async ({ page }, campo, texto) => { await expect(page.getByLabel(`${campo} *`, { exact: true })).toHaveValue(texto); });
Then('vejo o erro {string}', async ({ page }, texto) => { await expect(page.locator('.erro')).toHaveText(texto); });
Then('vejo {int} campos com erro', async ({ page }, n) => { await expect(page.locator('.campo.com-erro')).toHaveCount(n); });
Then('vejo {string}', async ({ page }, texto) => { await expect(page.getByText(texto).first()).toBeVisible(); });
Then('vejo o aviso {string}', async ({ page }, texto) => { await expect(page.locator('.aviso')).toHaveText(texto); });

// ---------- Doutor ----------
async function criarPaciente(request, ctx, extra = {}) {
  const r = await request.post('/api/cadastro', { data: { respostas: cadastro({ nome: ctx.nome, email: ctx.email, ...extra.cadastro }) } });
  const { token } = await r.json();
  const f = await request.put('/api/triagem', { data: { respostas: triagem(extra.triagem) }, headers: { 'x-cadastro': token } });
  expect(f.status()).toBe(200);
}
const HTML = '<img src=x onerror="window.invadido=1">';
Given('que existe um paciente com cadastro completo', async ({ request, ctx }) => { await criarPaciente(request, ctx); });
Given('que existe um paciente com HTML nas respostas', async ({ request, ctx }) => { await criarPaciente(request, ctx, { cadastro: { cidade: HTML }, triagem: { lesao_causa: HTML } }); });
When('eu entro na área do doutor', async ({ page }) => {
  await page.goto('/doutor');
  await page.getByLabel('E-mail ou usuário').fill('doutor');
  await page.getByLabel('Senha').fill(SENHA);
  await botao(page, 'Entrar').click();
  await etapa(page, 'Pacientes');
});
When('eu tento entrar com a senha errada', async ({ page }) => { await page.goto('/doutor'); await page.getByLabel('E-mail ou usuário').fill('outra-pessoa'); await page.getByLabel('Senha').fill('errada'); await botao(page, 'Entrar').click(); });
Then('vejo o formulário de login', async ({ page }) => { await etapa(page, 'Área do doutor'); await expect(page.getByLabel('Senha')).toBeVisible(); });
When('eu pesquiso esse paciente sem acento', async ({ page, ctx }) => {
  // Espera a resposta desta pesquisa: a lista inicial também pode ter 1 paciente e seria trocada logo depois do clique.
  const resposta = page.waitForResponse((r) => new URL(r.url()).searchParams.get('busca')?.startsWith('jose conceicao'));
  await page.getByLabel('Pesquisar paciente').fill(ctx.nome.replace('José Conceição', 'jose conceicao'));
  await resposta;
  await expect(page.getByRole('status').first()).toHaveText('1 paciente');
});
When('eu pesquiso por {string}', async ({ page }, texto) => { await page.getByLabel('Pesquisar paciente').fill(texto); });
When('eu clico no paciente', async ({ page, ctx }) => { await page.getByRole('row').filter({ hasText: ctx.nome }).getByRole('cell').nth(1).click(); await expect(page.getByRole('dialog', { name: ctx.nome })).toBeVisible(); await expect(page.locator('.bloco').first()).toBeVisible(); });
Then('vejo as respostas dos dois formulários', async ({ page }) => {
  await expect(page.locator('.bloco')).toHaveCount(2);
  await expect(page.locator('.bloco').first()).toContainText('Rua das Flores, 10');
  await expect(page.locator('.bloco').last()).toContainText('Queda de bicicleta');
});
Then('o paciente aparece como {string}', async ({ page }, texto) => { await expect(page.locator('.pacientes .selo')).toHaveText(texto); });
Given('que existe um paciente com outra condição, {string}', async ({ request, ctx }, condicao) => { await criarPaciente(request, ctx, { cadastro: { trial: ['Epilepsia', 'Outro'], trial_outro: condicao } }); });
Then('a lista tem as colunas {string}', async ({ page }, colunas) => { await expect(page.getByRole('table', { name: 'Pacientes' }).getByRole('columnheader')).toHaveText(colunas.split(', ')); });
Then('a linha do paciente mostra {string}, {string} e {string}', async ({ page, ctx }, trial, condicao, status) => {
  await expect(page.getByRole('row').filter({ hasText: ctx.nome }).getByRole('cell')).toHaveText([ctx.nome, ctx.email, cadastro().telefone, trial, condicao, status, /^\d{2}\/\d{2}\/\d{4}$/]);
});
Then('a linha do paciente mostra a data de hoje como data de inclusão', async ({ page, ctx }) => {
  const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  await expect(page.getByRole('row').filter({ hasText: ctx.nome }).getByRole('cell').last()).toHaveText(hoje);
});

// Três pacientes em que cada coluna dá uma sequência diferente da de cadastro (C, A, B).
Given('que existem três pacientes cadastrados fora da ordem alfabética', async ({ request, ctx }) => {
  ctx.trio = ctx.email.split('@')[0];
  const criar = (letra, nome, telefone, trial, trial_outro) => request.post('/api/cadastro', { data: { respostas: cadastro({ nome: `${nome} ${ctx.trio}`, email: `${letra}-${ctx.trio}@exemplo.com`, telefone, trial, ...(trial_outro && { trial_outro }) }) } });
  for (const p of [['c', 'Carla', '+55 11 90000-0001', ['Parkinson']], ['a', 'Álvaro', '+55 11 90000-0003', ['Epilepsia', 'Outro'], 'Distonia'], ['b', 'bruno', '+55 11 90000-0002', ['Alzheimer', 'Outro'], 'Ataxia']]) expect((await criar(...p)).ok()).toBe(true);
});
const nomesDoTrio = (page) => page.locator('.pacientes .abrir');
const comTrio = (ctx, nomes) => nomes.map((n) => `${n} ${ctx.trio}`);
When('eu pesquiso os três pacientes', async ({ page, ctx }) => { await page.getByLabel('Pesquisar paciente').fill(ctx.trio); await expect(page.getByRole('status').first()).toHaveText('3 pacientes'); await expect(nomesDoTrio(page)).toHaveCount(3); });
Then('a lista está em ordem de {string} decrescente', async ({ page, ctx }, coluna) => {
  await expect(page.getByRole('columnheader', { name: coluna })).toHaveAttribute('aria-sort', 'descending');
  await expect(nomesDoTrio(page)).toHaveText(comTrio(ctx, ['bruno', 'Álvaro', 'Carla']));
});
Then('cada cabeçalho ordena a lista na primeira vez e inverte na segunda', async ({ page, ctx }) => {
  const [A, B, C] = ['Álvaro', 'bruno', 'Carla'];
  // Status: os três estão incompletos; no empate ficam os mais novos primeiro. A ordem dos status é conferida nos testes da API.
  for (const [coluna, crescente, decrescente] of [['Nome', [A, B, C], [C, B, A]], ['E-mail', [A, B, C], [C, B, A]], ['WhatsApp', [C, B, A], [A, B, C]], ['Inclusão no seguinte trial', [B, A, C], [C, A, B]],
    ['Qual condição?', [B, A, C], [A, B, C]], ['Status/pagamento', [B, A, C], [B, A, C]], ['Data de inclusão', [C, A, B], [B, A, C]]]) {
    for (const [sentido, nomes] of [['ascending', crescente], ['descending', decrescente]]) {
      await botao(page, coluna).click();
      await expect(page.locator('th[aria-sort]')).toHaveText([coluna]);
      await expect(page.getByRole('columnheader', { name: coluna })).toHaveAttribute('aria-sort', sentido);
      await expect(nomesDoTrio(page)).toHaveText(comTrio(ctx, nomes));
    }
  }
});
When('eu escolho ordenar por {string}', async ({ page }, opcao) => { await page.getByLabel('Ordenar por').selectOption(opcao); });
Then('os três pacientes ficam em ordem alfabética', async ({ page, ctx }) => { await expect(nomesDoTrio(page)).toHaveText(comTrio(ctx, ['Álvaro', 'bruno', 'Carla'])); });
Then('a janela do paciente fecha', async ({ page }) => { await expect(page.getByRole('dialog')).toHaveCount(0); });
Then('vejo que as três chaves do Square estão configuradas', async ({ page }) => { await expect(page.getByRole('list', { name: 'Chaves do Square' }).getByText('Configurada')).toHaveCount(3); });
Then('nenhum texto ou campo passa da borda', async ({ page }) => {
  const fora = await page.evaluate(() => [...document.querySelectorAll('.papel *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && !e.closest('.isca') && getComputedStyle(e).display !== 'inline').map((e) => `${e.tagName}.${e.className}`));
  expect(fora).toEqual([]);
});
Then('o HTML aparece como texto e nada é executado', async ({ page }) => {
  await expect(page.getByText(HTML).first()).toBeVisible();
  expect(await page.evaluate(() => window.invadido)).toBeUndefined();
  await expect(page.locator('.expandido img')).toHaveCount(0);
});

// ---------- Configurações do doutor ----------
const listaDeEmails = (page) => page.getByRole('list', { name: 'E-mails que recebem os cadastros' });
async function incluirEmail(page, email) { await page.getByLabel('Enviar e-mail para').fill(email); await botao(page, 'Incluir').click(); }
When('eu incluo um novo e-mail na lista', async ({ page, ctx }) => { ctx.destino = `novo-${ctx.email}`; await incluirEmail(page, ctx.destino); });
When('eu tento incluir {string} na lista', async ({ page }, email) => { await incluirEmail(page, email); });
Then('o e-mail aparece na lista', async ({ page, ctx }) => { await expect(listaDeEmails(page)).toContainText(ctx.destino); });
Then('o próximo cadastro também vai para esse e-mail', async ({ request, ctx }) => {
  await criarPaciente(request, ctx);
  const [email] = (await (await request.get(`${FALSOS}/recebidos`)).json()).filter((r) => r.url === '/emails' && r.corpo.reply_to === ctx.email);
  expect(email.corpo.to).toContain(ctx.destino);
});
When('eu removo esse e-mail', async ({ page, ctx }) => { await botao(page, `Remover ${ctx.destino}`).click(); });
Then('o e-mail não aparece mais na lista', async ({ page, ctx }) => { await expect(listaDeEmails(page)).not.toContainText(ctx.destino); });
async function mudarForma(page, nome, ligar) {
  const resposta = page.waitForResponse((r) => r.url().endsWith('/doutor/pagamentos'));
  await page.getByRole('switch', { name: nome }).setChecked(ligar);
  expect((await resposta).status()).toBe(200);
}
When('eu desligo a forma de pagamento {string}', async ({ page }, nome) => { await mudarForma(page, nome, false); });
When('eu volto às configurações e ligo a forma {string}', async ({ page }, nome) => { await page.goto('/doutor'); await botao(page, 'Configurações').click(); await mudarForma(page, nome, true); });
Then(/^a página inicial e os termos (não citam|citam) "(.+)"$/, async ({ page }, como, nome) => {
  for (const [endereco, onde] of [['/', '#formas'], ['/cadastro', '.termos']]) {
    await page.goto(endereco);
    const texto = expect(page.locator(onde));
    await expect(page.locator(onde)).toContainText('artão de crédito');
    await (como === 'citam' ? texto.toContainText(nome) : texto.not.toContainText(nome));
  }
});

// ---------- Usuários do painel ----------
const loginDaSecretaria = (ctx) => ctx.email.split('@')[0].slice(0, 30);
const linhaDaSecretaria = (page, ctx) => page.getByRole('table', { name: 'Usuários cadastrados' }).getByRole('row').filter({ hasText: ctx.email });
const cpfDe = (ctx) => (ctx.cpf ||= cpfInventado(Math.floor(Math.random() * 999_999_999)));
async function preencherLogin(page, usuario, senha) { await page.getByLabel('E-mail ou usuário').fill(usuario); await page.getByLabel('Senha').fill(senha); await botao(page, 'Entrar').click(); }
When('eu crio o acesso da secretária', async ({ page, ctx }) => {
  await page.getByLabel('Nome', { exact: true }).fill(`Rita ${loginDaSecretaria(ctx)}`);
  await page.getByLabel('CPF').fill(cpfDe(ctx));
  await page.getByLabel('E-mail (login)').fill(ctx.email);
  await page.getByLabel('Senha (12 caracteres ou mais)').fill(SENHA);
  await botao(page, 'Criar acesso').click();
  await expect(linhaDaSecretaria(page, ctx)).toContainText('Só cadastros');
});
When('eu excluo o acesso da secretária', async ({ page, ctx }) => {
  await botao(page, `Excluir Rita ${loginDaSecretaria(ctx)}`).click();
  await botao(page, 'Sim, excluir').click();
  await expect(linhaDaSecretaria(page, ctx)).toHaveCount(0);
});
When('eu seleciono a linha da secretária', async ({ page, ctx }) => { await linhaDaSecretaria(page, ctx).getByRole('cell', { name: ctx.email }).click(); });
When('eu mudo o tipo de acesso para {string} e salvo', async ({ page, ctx }, tipo) => {
  const ficha = page.getByRole('form', { name: `Cadastro de Rita ${loginDaSecretaria(ctx)}` });
  await expect(ficha.getByLabel('CPF')).toHaveValue(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
  await ficha.getByLabel('Tipo de acesso').selectOption(tipo);
  await botao(ficha, 'Salvar').click();
});
Then('a linha da secretária mostra {string}', async ({ page, ctx }, texto) => { await expect(linhaDaSecretaria(page, ctx)).toContainText(texto); });
When('eu troco a senha da secretária para {string}', async ({ page, ctx }, senha) => {
  await botao(page, `Trocar senha de Rita ${loginDaSecretaria(ctx)}`).click();
  await page.getByLabel('Nova senha (12 caracteres ou mais)').fill(senha);
  await botao(page, 'Salvar senha').click();
  await expect(page.getByRole('status').filter({ hasText: 'trocada' })).toBeVisible();
});
When('eu tento criar outro acesso com o mesmo CPF', async ({ page, ctx }) => {
  await page.getByLabel('Nome', { exact: true }).fill('Outra Exemplo');
  await page.getByLabel('CPF').fill(cpfDe(ctx));
  await page.getByLabel('E-mail (login)').fill(`outra-${ctx.email}`);
  await page.getByLabel('Senha (12 caracteres ou mais)').fill(SENHA);
  await botao(page, 'Criar acesso').click();
});
When('a secretária entra na área do doutor', async ({ page, ctx }) => { await etapa(page, 'Área do doutor'); await preencherLogin(page, ctx.email, SENHA); await etapa(page, 'Pacientes'); });
When('a secretária tenta entrar', async ({ page, ctx }) => { await etapa(page, 'Área do doutor'); await preencherLogin(page, ctx.email, SENHA); });
Then('não vejo os botões {string} e {string}', async ({ page }, a, b) => { for (const nome of [a, b]) await expect(botao(page, nome)).toHaveCount(0); });
When('a secretária pede uma senha nova', async ({ page, ctx }) => { await botao(page, 'Esqueci minha senha').click(); await page.getByLabel('E-mail').fill(ctx.email); await botao(page, 'Enviar link').click(); });
When('a secretária abre o link do e-mail e cria a senha {string}', async ({ page, request, ctx }, senha) => {
  const email = (await (await request.get(`${FALSOS}/recebidos`)).json()).find((r) => r.url === '/emails' && r.corpo.to.includes(ctx.email));
  await page.goto('/');
  await page.goto(email.corpo.text.match(/https?:\S+#senha=\S+/)[0]);
  await etapa(page, 'Criar senha nova');
  expect(page.url()).not.toContain('senha=');
  await page.getByLabel('Senha nova (12 caracteres ou mais)').fill(senha);
  await botao(page, 'Salvar senha').click();
});
Then('a secretária entra com a senha {string}', async ({ page, ctx }, senha) => { await preencherLogin(page, ctx.email, senha); await etapa(page, 'Pacientes'); });
