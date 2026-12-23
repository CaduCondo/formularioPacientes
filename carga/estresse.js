// Estresse: sobe até 250 usuários para passar do limite confortável. Pode ficar lento, não pode quebrar,
// e no fim (etapa "recuperacao") precisa voltar a responder rápido.
import { doutor, resumir, visitante } from './comum.js';
export { doutor, visitante };
export function recuperacao() { visitante(); }
export const options = {
  noCookiesReset: true, // o k6 apaga os cookies a cada volta; o doutor entra só na primeira
  scenarios: {
    pico: { executor: 'ramping-vus', exec: 'visitante', stages: [{ duration: '20s', target: 100 }, { duration: '30s', target: 250 }, { duration: '10s', target: 0 }], gracefulRampDown: '10s' },
    recuperacao: { executor: 'constant-vus', exec: 'recuperacao', vus: 5, startTime: '75s', duration: '15s' },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    'http_req_duration{tipo:pagina}': ['p(95)<5000'], 'http_req_duration{tipo:gravacao}': ['p(95)<8000'],
    'http_req_duration{scenario:recuperacao}': ['p(95)<500'], 'http_req_failed{scenario:recuperacao}': ['rate<0.01'],
  },
};
export const handleSummary = resumir('estresse');
