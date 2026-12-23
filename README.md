# Brain Leap Consulting: cadastro de pacientes

Site da consultoria em pesquisa clínica do Dr. Benedito Amorim. O paciente conhece o serviço, preenche os dois formulários e paga; o doutor pesquisa os pacientes e vê todas as respostas.

```mermaid
flowchart LR
  A[Página inicial] --> B[Formulário 1<br>Cadastro inicial]
  B --> C[Formulário 2<br>Pré-triagem de lesão medular]
  B -->|não tem lesão medular| D
  C --> D[Concluído]
  D --> E[E-mail com as respostas]
  D --> F[Pagamento no Square]
  F -->|aviso assinado| G[Status: pago]
  H[Área do doutor] --> I[Pesquisa e respostas]
```

## Rodar no computador
Precisa do Node 22 ou mais novo.

```bash
npm install
cp .env.exemplo .env     # no Windows: copy .env.exemplo .env
npm start                # http://localhost:3000
```

O banco local é criado sozinho na pasta `.dados/`. O usuário e a senha locais da área do doutor estão no `.env`.

## Testar
```bash
npm test                  # unitários e API
npx playwright install chromium
npm run bdd               # cenários em português: API, web e celular
npm run bdd:ver           # os mesmos, vendo rodar
```

Mais em [docs/TESTES.md](docs/TESTES.md). Para ligar banco, e-mail, login e pagamento em produção: [docs/CONFIGURAR.md](docs/CONFIGURAR.md).
