# language: pt
Funcionalidade: Cadastro do paciente
  Para participar da busca por pesquisas clínicas

  @sanity
  Cenário: Jornada completa com lesão medular, e-mail e pagamento
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu preencho meus dados
    E eu escolho o trial "Lesão medular"
    Então vejo "Cadastro inicial salvo"
    Quando eu começo a pré-triagem
    Então meus dados já vêm preenchidos
    Quando eu completo a pré-triagem como "Masculino"
    Então vejo "Cadastro concluído"
    E o e-mail com minhas respostas foi enviado
    Quando eu vou pagar
    Então chego à página de pagamento do Square
    Quando o Square confirma o pagamento
    E eu volto para o cadastro
    Então vejo "Pagamento confirmado"

  Cenário: Sem lesão medular, termino sem o formulário 2
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu preencho meus dados
    E eu escolho o trial "Parkinson"
    E eu clico no botão "Terminar cadastro"
    Então vejo "Cadastro concluído"

  Cenário: Campos obrigatórios
    Dado que eu abro o cadastro
    Quando eu clico no botão "Continuar"
    Então vejo o erro "Para continuar, é preciso concordar com todos os itens."
    Quando eu aceito os termos
    E eu clico no botão "Continuar"
    Então vejo 8 campos com erro

  Cenário: Recarregar a página não perde o que digitei
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu digito "Maria Rascunho" no campo "Nome completo"
    E eu recarrego a página
    Então o campo "Nome completo" tem "Maria Rascunho"

  Cenário: Corrigir os dados depois de salvar
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu preencho meus dados
    E eu escolho o trial "Parkinson"
    E eu clico no botão "Corrigir meus dados"
    E eu digito "Recife" no campo "Cidade"
    E eu clico no botão "Continuar"
    E eu clico no botão "Salvar e continuar"
    Então vejo "Cadastro inicial salvo"

  Cenário: Voltar do Square em outro aparelho não pede novo cadastro
    Quando eu abro a página "/cadastro?pago=1"
    Então vejo a etapa "Recebemos seu retorno do Square"
