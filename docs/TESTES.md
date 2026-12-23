# Testes

| Tipo | Ferramenta | Comando | Quando roda |
|---|---|---|---|
| Unitários e API | `node:test` + PGlite | `npm test` | todo PR e `main` |
| Sanity | Playwright, `@sanity` | `npm run sanity` | antes dos funcionais |
| Funcionais (API, web, celular) | Playwright + playwright-bdd | `npm run bdd` | todo PR e `main` |
| Smoke | Playwright, `@smoke` (só leitura) | `BASE_URL=https://... npm run smoke` | depois de cada deploy de produção |
| Performance (5 usuários) | k6 | `npm run carga:performance` | todo PR e `main` |
| Carga (40 usuários) | k6 | `npm run carga:carga` | todo PR e `main` |
| Estresse (até 250 usuários) e recuperação | k6 | `npm run carga:estresse` | todo PR e `main` |

**Por que estas ferramentas:** Playwright com BDD em português é o mesmo do siteVendas e cobre API, navegador e celular com uma ferramenta só. O k6 é feito para carga, usa JavaScript e reaproveita a massa e os formulários do projeto.

E-mail e pagamento são testados com um Resend e um Square de mentira (`test/falsos.js`): nada sai para fora.

## No fim do CI
`tools/ci/relatar.js` escreve o resumo da execução, abre uma issue `bug` + `ci-automatico` por falha (sem repetir), fecha a issue quando o teste volta a passar na `main` e manda o e-mail verde ou vermelho.

## k6 no computador
Instale pelo site do k6 e deixe rodando, em dois terminais, o servidor de mentira (`PORT=3101 node test/falsos.js`) e o site com as variáveis do job `carga` em `.github/workflows/ci.yml`. O script se recusa a rodar contra endereço que não seja local.
