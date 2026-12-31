# Idiomas

O caminho do paciente (página inicial, privacidade, formulários, termos, erros e pagamento) existe em português, inglês, espanhol, francês, italiano e chinês simplificado. A área do doutor e o e-mail da equipe ficam em português.

- **Endereço.** Cada idioma tem o seu: `/`, `/en`, `/es`, `/fr`, `/it`, `/zh`, e depois `/en/cadastro`. Dá para mandar o link já no idioma do paciente.
- **Data e telefone.** O campo segue o idioma (`data` e `ddi` em `public/idiomas.js`, formatos em `public/formatos.js`). A data é gravada em `AAAA-MM-DD` e o telefone com `+` e o código do país; o painel mostra `DD/MM/AAAA`.
- **Respostas.** As opções são gravadas sempre em português. O que o paciente escreve com as próprias palavras fica como ele escreveu. O idioma dele aparece no painel e no e-mail.
- **Square.** O nome do serviço vai no idioma do paciente, mas o idioma da página de pagamento é o do local configurado na conta do Square, não o do comprador.

## Mudar um texto
1. Mude o texto em português (`public/formularios.js`, `public/cadastro.js`, `public/index.html`...).
2. Mude a chave e as traduções em `idiomas/formularios.js` ou `idiomas/paginas.js`.
3. Rode `npm run idiomas`. Ele refaz `public/en*`, `public/es*`, `public/idiomas/` e os outros. Não edite esses arquivos à mão.

`npm test` falha se faltar tradução ou se os arquivos gerados estiverem velhos.

## Incluir um idioma
1. Uma linha em `public/idiomas.js`, o país em `public/formatos.js` e o código em `idiomas/ordem.js`.
2. Uma tradução a mais em cada linha das duas tabelas de `idiomas/`.
3. O código na regra `/(en|es|fr|it|zh)/cadastro` do `vercel.json`.
4. `npm run idiomas`, e o idioma nos exemplos de `features/web/idiomas.feature`.
