import { defineConfig, devices } from '@playwright/test';
import { defineBddProject } from 'playwright-bdd';
import { CHAVE_WEBHOOK, SENHA } from './test/massa.js';

const PORTA = Number(process.env.TEST_PORT || 3100);
const FALSOS = `http://localhost:${PORTA + 1}`;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORTA}`;
// Na nuvem do Claude o Chromium fica em /opt/pw-browsers; no computador vale o do `npx playwright install`.
const launchOptions = { executablePath: process.env.CHROMIUM_PATH || undefined, slowMo: Number(process.env.SLOWMO || 0) };
const projeto = (name, use) => ({ ...defineBddProject({ name, features: `features/${name}/*.feature`, steps: 'features/steps/*.js' }), use: { baseURL: BASE_URL, launchOptions, ...use } });

export default defineConfig({
  timeout: 45_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: 0, // teste que só passa na segunda vez é defeito: não esconder
  reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'resultado-bdd.json' }]],
  use: { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  // Com BASE_URL (site publicado) nada é ligado aqui: rode só o smoke, que não grava nada.
  webServer: process.env.BASE_URL ? undefined : [
    { command: 'node test/falsos.js', url: `${FALSOS}/recebidos`, env: { PORT: String(PORTA + 1) } },
    {
      command: 'node src/servidor.js', url: `${BASE_URL}/api/saude`,
      env: {
        PORT: String(PORTA), SITE_URL: BASE_URL, PGLITE: 'memoria', DATABASE_URL: process.env.DATABASE_URL || '', LIMITE_CADASTROS: '100000',
        ADMIN_USUARIO: 'doutor', ADMIN_SENHA: SENHA, RESEND_API_KEY: 'teste', EMAIL_PARA: 'destino@exemplo.com', RESEND_URL: FALSOS,
        SQUARE_ACCESS_TOKEN: 'teste', SQUARE_LOCATION_ID: 'L1', SQUARE_WEBHOOK_KEY: CHAVE_WEBHOOK, SQUARE_URL: FALSOS,
      },
    },
  ],
  projects: [projeto('api', {}), projeto('web', devices['Desktop Chrome']), projeto('mobile', devices['Pixel 7'])],
});
