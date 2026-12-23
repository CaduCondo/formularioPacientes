# language: pt
Funcionalidade: Página inicial
  Para entender a consultoria antes de me cadastrar

  @smoke @sanity
  Cenário: Conhecer o serviço
    Dado que eu abro a página inicial
    Então vejo o serviço, as 5 etapas, os avisos, o valor "US$ 320" e o Dr. Benedito
    E a página não tem erros no navegador

  @smoke
  Cenário: Ir para o cadastro e para a área do doutor
    Dado que eu abro a página inicial
    Quando eu clico em "Começar meu cadastro"
    Então vejo a etapa "Termos do serviço"
    Quando eu abro a página inicial
    E eu clico em "Área do doutor"
    Então vejo o formulário de login
