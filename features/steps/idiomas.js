// Passos do site em outros idiomas. As traduções esperadas vêm das mesmas tabelas que geram o site.
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { PAGINAS } from '../../idiomas/paginas.js';
import { TEXTOS } from '../../idiomas/formularios.js';
import { textosDe } from '../../idiomas/ordem.js';
import { CADASTRO, TRIAGEM, secoesVisiveis } from '../../public/formularios.js';
import { IDIOMAS, tradutor } from '../../public/idiomas.js';
import { cadastro, triagem } from '../../test/massa.js';
import { confirmarNoSquare, preencher, test } from './passos.js';

const { When, Then } = createBdd(test);
const FALSOS = `http://localhost:${Number(process.env.TEST_PORT || 3100) + 1}`;
const botao = (page, nome) => page.getByRole('button', { name: nome, exact: true });
const etapa = (page, nome) => expect(page.getByRole('heading', { level: 1, name: nome, exact: true })).toBeVisible();

/** Nenhum texto fixo em português, nada passando da borda e nenhuma rolagem lateral. */
async function conferirTela(page, ctx) {
  await expect(page.locator('html')).toHaveAttribute('lang', ctx.idioma.lang);
  const textos = await page.evaluate(() => {
    const achados = [];
    const nos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (nos.nextNode()) if (!nos.currentNode.parentElement.closest('.idiomas, script, noscript')) achados.push(nos.currentNode.data.trim());
    for (const e of document.querySelectorAll('[placeholder], [aria-label]')) if (!e.closest('.idiomas')) achados.push(e.placeholder, e.getAttribute('aria-label'));
    return achados.filter(Boolean);
  });
  // "ã" e "õ" não existem nos outros idiomas do site: pegam também as frases montadas em pedaços.
  const emPortugues = textos.filter((x) => (x in ctx.textos && ctx.textos[x] !== x) || /[ãõ]/i.test(x.replaceAll('São Paulo', '')));
  expect(emPortugues).toEqual([]);
  const fora = await page.evaluate(() => [...document.querySelectorAll('.papel *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && !e.closest('.isca') && getComputedStyle(e).display !== 'inline').map((e) => `${e.tagName}.${e.className}: ${e.textContent}`));
  expect(fora).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

When('eu escolho o idioma {string}', async ({ page, ctx }, nome) => {
  ctx.idioma = IDIOMAS.find((i) => i.nome === nome);
  ctx.textos = ctx.idioma.id === 'pt' ? {} : { ...textosDe(TEXTOS, ctx.idioma.id), ...textosDe(PAGINAS, ctx.idioma.id) };
  ctx.t = tradutor(ctx.textos);
  await page.locator('.idiomas summary').click();
  await page.getByRole('link', { name: nome, exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', ctx.idioma.lang);
});
When('eu faço o cadastro inteiro nesse idioma', async ({ page, ctx }) => {
  const { t } = ctx;
  await conferirTela(page, ctx);
  await page.getByRole('link', { name: t('Começar meu cadastro'), exact: true }).first().click();
  await etapa(page, t('Termos do serviço'));
  await botao(page, t('Continuar')).click();
  await expect(page.locator('.erro')).toHaveText(t('Para continuar, é preciso concordar com todos os itens.'));
  const dados = cadastro({ nome: ctx.nome, email: ctx.email });
  for (const [i, s] of CADASTRO.secoes.entries()) {
    await etapa(page, t(s.titulo));
    await conferirTela(page, ctx);
    await preencher(page, s, dados, t, ctx.idioma.data);
    await botao(page, t(i === 2 ? 'Salvar e continuar' : 'Continuar')).click();
  }
  await etapa(page, t('Cadastro inicial salvo'));
  await conferirTela(page, ctx);
  await botao(page, t('Preencher a pré-triagem')).click();
  const { nome, sobrenome, email, ...r } = triagem({ genero: 'Outro', espasticidade: 'Sim', toque: 'Parcialmente', filho: 'Sim' }); // mostra todas as perguntas
  const secoes = secoesVisiveis(TRIAGEM, r);
  expect(secoes).toHaveLength(TRIAGEM.secoes.length);
  for (const [i, s] of secoes.entries()) {
    await etapa(page, t(s.titulo));
    await preencher(page, s, r, t);
    await conferirTela(page, ctx);
    await botao(page, t(i === secoes.length - 1 ? 'Enviar respostas' : 'Continuar')).click();
  }
});
Then('vejo {string} nesse idioma', async ({ page, ctx }, texto) => { await etapa(page, ctx.t(texto)); await conferirTela(page, ctx); });
When('eu pago com cartão nesse idioma', async ({ page, request, baseURL, ctx }) => {
  await botao(page, ctx.t('Pagar com cartão')).click();
  await page.waitForURL(/\/pagar\//);
  ctx.pedido = `pedido-${page.url().split('/pagar/')[1]}`;
  await confirmarNoSquare(request, baseURL, ctx);
});
Then('volto para o cadastro no mesmo idioma, com o pagamento confirmado', async ({ page, request, ctx }) => {
  const pedido = (await (await request.get(`${FALSOS}/recebidos`)).json()).find((x) => `pedido-${x.corpo?.idempotency_key}` === ctx.pedido).corpo;
  expect(pedido.quick_pay.name).toBe(ctx.t('Consultoria em pesquisa clínica (3 meses)'));
  expect(new URL(pedido.checkout_options.redirect_url).pathname).toBe(`${ctx.idioma.prefixo}/cadastro`);
  await page.goto(pedido.checkout_options.redirect_url);
  await expect(page.getByRole('heading', { name: ctx.t('Pagamento confirmado'), exact: true })).toBeVisible();
  await conferirTela(page, ctx);
});
Then('a equipe recebe as opções em português e o idioma do paciente', async ({ request, ctx }) => {
  const email = (await (await request.get(`${FALSOS}/recebidos`)).json()).find((x) => x.url === '/emails' && x.corpo.reply_to === ctx.email).corpo.text;
  for (const trecho of [`Idioma do paciente: ${ctx.idioma.painel}.`, 'Inclusão no seguinte trial: Lesão medular', 'Apresenta espasticidade?: Sim', 'Consegue sentir o toque abaixo do nível da lesão?: Parcialmente']) expect(email).toContain(trecho);
});
Then('a página não tem texto em português', async ({ page, ctx }) => { await conferirTela(page, ctx); });
When('eu abro a política de privacidade nesse idioma', async ({ page, ctx }) => { await page.getByRole('contentinfo').getByRole('link', { name: ctx.t('Privacidade'), exact: true }).click(); });

// ---------- Data e telefone ----------
const caixa = (page, id) => page.locator(`[data-campo="${id}"] input`);
const digitar = async (page, id, texto) => { await caixa(page, id).press('End'); await caixa(page, id).pressSequentially(texto); await caixa(page, id).press('Tab'); };
When('eu aceito os termos nesse idioma', async ({ page, ctx }) => {
  await preencher(page, CADASTRO.secoes[0], cadastro(), ctx.t);
  await botao(page, ctx.t('Continuar')).click();
  await etapa(page, ctx.t('Dados do paciente'));
});
When('eu digito a data {string} e o celular {string}', async ({ page }, data, celular) => { await digitar(page, 'nascimento', data); await digitar(page, 'telefone', celular); });
Then('a data aparece como {string}, por extenso {string}, e o celular como {string}', async ({ page }, data, extenso, celular) => {
  await expect(caixa(page, 'nascimento')).toHaveValue(data);
  await expect(page.locator('#c-nascimento-ajuda')).toHaveText(extenso);
  await expect(caixa(page, 'telefone')).toHaveValue(celular);
});
When('eu apago o celular e digito {string}', async ({ page }, celular) => { await caixa(page, 'telefone').fill(''); await digitar(page, 'telefone', celular); });
When('eu clico em continuar nesse idioma', async ({ page, ctx }) => { await botao(page, ctx.t('Continuar')).click(); });
Then('o campo {string} mostra o erro {string}', async ({ page }, id, erro) => { await expect(page.locator(`#c-${id}-erro`)).toHaveText(erro); });
