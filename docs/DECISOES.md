# Decisões

- **Sem framework de tela.** HTML, CSS e JS puros, como no siteVendas: poucas páginas, carrega rápido e não precisa de build.
- **Banco: Postgres na Neon**, escolha do CaDu em 23/12/2026. O código usa só `DATABASE_URL`, então qualquer Postgres serve. No computador e nos testes unitários usa PGlite; no CI, Postgres 17.
- **Os dois formulários em sequência.** O formulário 2 é específico de lesão medular; quem não marcou "Lesão medular" pode terminar sem ele.
- **Obrigatórios.** Formulário 1: os do Google Forms, menos "Complemento", porque nem todo endereço tem. Formulário 2: identificação e dados básicos da lesão; o resto é opcional, em especial as perguntas íntimas.
- **Opções do formulário 2.** O documento original tinha campos livres. Viraram opções com um espaço para explicar melhor. Ele também avisa que não foi conferido com o REDCap original do Miami Project: vale o Dr. Benedito revisar.
- **Altura em centímetros**, convertida para pés e polegadas na leitura.
- **Formas de pagamento.** O PDF cita cartão de crédito e transferência; o Google Forms cita também débito e Zelle. O site usa a lista completa, e o doutor liga e desliga cada uma no painel. O Square aceita crédito e débito na mesma página, então o botão de cartão só some com os dois desligados.
- **Destinatários dos cadastros** ficam no banco e são mudados no painel. Sempre fica pelo menos um, e toda mudança é registrada em `acessos`.
- **Link do Square.** O link enviado é de um pedido único, já pago. A API cria um link por paciente, e o número do pedido liga o pagamento ao paciente.
- **Login do doutor** vem de variáveis de ambiente, com sessão de 8 horas guardada no banco. Trocar a senha encerra as sessões.
- **Outros usuários do painel** ficam no banco, com senha em scrypt. Leem os cadastros e reenviam o e-mail; pagamento, configurações e usuários são só de administrador. Entram com o e-mail; e-mail e CPF não se repetem. Quem foi criado antes, com nome de usuário, continua entrando com ele. O CPF só aparece para administrador. Trocar a senha ou excluir encerra o acesso na hora.
- **Senha esquecida.** Ninguém consegue ver uma senha, nem o sistema: a pessoa recebe um link por e-mail, que vale 1 hora e uma vez só. A resposta da tela é igual exista ou não o usuário.
- **Cores.** Tiradas do PDF da apresentação: marinho `#101d40`, magenta `#98236d` e fundo claro `#edf4f8`. O logotipo e as fotos também são de lá.
- **Rascunho do paciente** fica só na aba do navegador (`sessionStorage`).
- **Idiomas.** Um endereço por idioma (`/en`, `/zh/cadastro`), com páginas geradas e guardadas no repositório: funciona sem JavaScript, não pisca em português e dá para mandar o link certo. Detalhes em [IDIOMAS.md](IDIOMAS.md).
- **Ordem da lista de pacientes.** Feita no banco, para valer em todas as páginas e não só na aberta. Abre com os mais novos primeiro; quem não tem a coluna preenchida fica sempre no fim.
