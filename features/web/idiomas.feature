# language: pt
Funcionalidade: Site no idioma do paciente
  Para entender o serviço, me cadastrar e pagar na minha língua

  @sanity
  Esquema do Cenário: Da página inicial ao pagamento no idioma escolhido
    Dado que eu abro a página inicial
    Quando eu escolho o idioma "<idioma>"
    E eu faço o cadastro inteiro nesse idioma
    Então vejo "Cadastro concluído" nesse idioma
    E a equipe recebe as opções em português e o idioma do paciente
    Quando eu pago com cartão nesse idioma
    Então volto para o cadastro no mesmo idioma, com o pagamento confirmado

    Exemplos:
      | idioma   |
      | English  |
      | Español  |
      | Français |
      | Italiano |
      | 中文       |

  Cenário: Trocar de idioma no meio não perde o que digitei
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu digito "Maria Rascunho" no campo "Nome completo"
    E eu escolho o idioma "Français"
    Então vejo "Dados do paciente" nesse idioma
    E o campo "Nom complet" tem "Maria Rascunho"

  Cenário: Trocar de idioma na volta do Square em outro aparelho
    Quando eu abro a página "/cadastro?pago=1"
    E eu escolho o idioma "Italiano"
    Então vejo "Recebemos seu retorno do Square" nesse idioma

  @smoke
  Esquema do Cenário: Cada idioma está no ar
    Dado que eu abro a página inicial
    Quando eu escolho o idioma "<idioma>"
    Então a página não tem texto em português
    E a página não tem erros no navegador
    Quando eu abro a política de privacidade nesse idioma
    Então vejo "Privacidade" nesse idioma

    Exemplos:
      | idioma   |
      | English  |
      | Español  |
      | Français |
      | Italiano |
      | 中文       |
