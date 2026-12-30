# formularioPacientes · guia

Site da consultoria em pesquisa clínica do Dr. Benedito Amorim (Brain Leap Consulting LLC): apresentação, 2 formulários do paciente, área do doutor e pagamento no Square. Responda ao CaDu em português simples; ele é QA.

## Regras que não podem quebrar
1. **O repositório é público e os dados são de saúde.** Nenhum dado real de paciente, e-mail pessoal ou chave em código, teste, issue, log ou imagem. Massa de teste só em `test/massa.js`, com pessoas inventadas.
2. As perguntas vivem só em `public/formularios.js`. Tela, validação do servidor, e-mail e área do doutor leem de lá. O paciente vê a tradução (`idiomas/`), mas a opção é gravada em português.
3. O cadastro nunca se perde: e-mail ou Square fora do ar não pode impedir o paciente de terminar.
4. "Pago" só muda por aviso assinado do Square ou por administrador do painel (o doutor e quem ele marcar).
5. Teste de carga nunca roda contra produção (grava cadastros).

## Fluxo
Issue → branch → cenário `.feature` → código → `npm test` e `npm run bdd` → PR com `Closes #N` → CI verde → merge na `main` (a Vercel publica) → smoke em produção.

## Estrutura
- `public/` site (HTML, CSS e JS puros) · `src/app.js` regras da API · `src/banco.js`, `src/esquema.js` Postgres · `src/ajustes.js` destinatários e formas de pagamento do painel · `src/usuarios.js` acessos da secretária e outros · `src/email.js` Resend · `src/square.js` pagamento
- `idiomas/` traduções (en, es, fr, it, zh). Mudou texto do paciente: atualize a tabela e rode `npm run idiomas`; `public/en*` e afins são gerados · `public/idiomas.js` lista de idiomas
- `api/index.js` entrada da Vercel · `src/servidor.js` servidor local
- `test/` unitários e API · `features/` BDD (api, web, mobile) · `carga/` k6 · `tools/ci/relatar.js` relatório, issues e e-mail

Docs: `docs/CONFIGURAR.md`, `docs/TESTES.md`, `docs/IDIOMAS.md`, `docs/DECISOES.md`.
