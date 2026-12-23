// Carga: 40 pacientes ao mesmo tempo, bem acima do esperado para a consultoria.
import { doutor, resumir, visitante } from './comum.js';
export { doutor, visitante };
export const options = {
  noCookiesReset: true, // o k6 apaga os cookies a cada volta; o doutor entra só na primeira
  scenarios: {
    pacientes: { executor: 'ramping-vus', exec: 'visitante', stages: [{ duration: '15s', target: 40 }, { duration: '45s', target: 40 }, { duration: '5s', target: 0 }] },
    doutor: { executor: 'constant-vus', vus: 2, duration: '60s', exec: 'doutor' },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'], checks: ['rate>0.99'],
    'http_req_duration{tipo:pagina}': ['p(95)<300'], 'http_req_duration{tipo:gravacao}': ['p(95)<800'], 'http_req_duration{tipo:consulta}': ['p(95)<800'],
  },
};
export const handleSummary = resumir('carga');
