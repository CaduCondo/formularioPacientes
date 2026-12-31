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

  Esquema do Cenário: Data e celular no formato do idioma
    Dado que eu abro o cadastro
    Quando eu escolho o idioma "<idioma>"
    E eu aceito os termos nesse idioma
    E eu digito a data "<digito>" e o celular "<numero>"
    Então a data aparece como "<data>", por extenso "<extenso>", e o celular como "<celular>"

    Exemplos:
      | idioma | digito | numero | data | extenso | celular |
      | English | 03041980 | 3055550123 | 03/04/1980 | March 4, 1980 | +1 (305) 555-0123 |
      | Español | 04031980 | 612345678 | 04/03/1980 | 4 de marzo de 1980 | +34 612 34 56 78 |
      | Français | 04031980 | 0639980000 | 04/03/1980 | 4 mars 1980 | +33 6 39 98 00 00 |
      | Italiano | 4/3/1980 | 3123456789 | 04/03/1980 | 4 marzo 1980 | +39 312 345 6789 |
      | 中文 | 1980/3/4 | 13123456789 | 1980/03/04 | 1980年3月4日 | +86 131 2345 6789 |
      | Português | 04031980 | 11912345678 | 04/03/1980 | 4 de março de 1980 | +55 11 91234-5678 |

  Cenário: Trocar de idioma não troca o dia com o mês
    Dado que eu abro o cadastro
    Quando eu escolho o idioma "English"
    E eu aceito os termos nesse idioma
    E eu digito a data "03041980" e o celular "3055550123"
    E eu escolho o idioma "Português"
    Então a data aparece como "04/03/1980", por extenso "4 de março de 1980", e o celular como "+1 (305) 555-0123"
    Quando eu escolho o idioma "中文"
    Então a data aparece como "1980/03/04", por extenso "1980年3月4日", e o celular como "+1 (305) 555-0123"

  Cenário: Dia no lugar do mês e celular sem país são avisados
    Dado que eu abro o cadastro
    Quando eu escolho o idioma "English"
    E eu aceito os termos nesse idioma
    E eu digito a data "31121980" e o celular "3055550123"
    E eu apago o celular e digito "11912345678"
    E eu clico em continuar nesse idioma
    Então o campo "nascimento" mostra o erro "Check the date. Use month, day and year: MM/DD/YYYY."
    E o campo "telefone" mostra o erro "Check the number and the country code. Example: +1 (305) 555-0123"
