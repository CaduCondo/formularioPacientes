// Performance: poucos usuários. Mede se o site é rápido no dia a dia.
import { doutor, resumir, visitante } from './comum.js';
export { doutor, visitante };
export const options = {
  noCookiesReset: true, // o k6 apaga os cookies a cada volta; o doutor entra só na primeira
  scenarios: {
    pacientes: { executor: 'constant-vus', vus: 5, duration: '30s', exec: 'visitante' },
    doutor: { executor: 'constant-vus', vus: 1, duration: '30s', exec: 'doutor' },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'], checks: ['rate>0.99'],
    'http_req_duration{tipo:pagina}': ['p(95)<150'], 'http_req_duration{tipo:gravacao}': ['p(95)<300'], 'http_req_duration{tipo:consulta}': ['p(95)<300'],
  },
};
export const handleSummary = resumir('performance');
