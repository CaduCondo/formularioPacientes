# language: pt
Funcionalidade: Uso no celular

  @smoke
  Esquema do Cenário: Páginas cabem na tela
    Quando eu abro a página "<pagina>"
    Então não há rolagem lateral

    Exemplos:
      | pagina       |
      | /            |
      | /cadastro    |
      | /doutor      |
      | /privacidade |

  @sanity
  Cenário: Cadastro completo pelo celular
    Dado que eu abro o cadastro
    Quando eu aceito os termos
    E eu preencho meus dados
    E eu escolho o trial "Lesão medular"
    E eu começo a pré-triagem
    E eu completo a pré-triagem como "Feminino"
    Então vejo "Cadastro concluído"
    E não há rolagem lateral

  Cenário: Configurações pelo celular
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    Então vejo "Quem recebe os cadastros"
    E não há rolagem lateral
