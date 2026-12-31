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
    E nenhum texto ou campo passa da borda
    E não há rolagem lateral

  Cenário: Configurações pelo celular
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    Então vejo "Quem recebe os cadastros"
    E não há rolagem lateral

  Cenário: Lista de pacientes pelo celular
    Dado que existe um paciente com cadastro completo
    Quando eu entro na área do doutor
    E eu pesquiso esse paciente sem acento
    Então não há rolagem lateral
    Quando eu clico no paciente
    Então vejo as respostas dos dois formulários
    E não há rolagem lateral

  Cenário: Ordenar a lista pelo celular
    Dado que existem três pacientes cadastrados fora da ordem alfabética
    Quando eu entro na área do doutor
    E eu pesquiso os três pacientes
    E eu escolho ordenar por "Nome: A a Z"
    Então os três pacientes ficam em ordem alfabética
    E não há rolagem lateral

  Esquema do Cenário: Cadastro pelo celular em outro idioma
    Dado que eu abro a página inicial
    Quando eu escolho o idioma "<idioma>"
    E eu faço o cadastro inteiro nesse idioma
    Então vejo "Cadastro concluído" nesse idioma

    Exemplos:
      | idioma   |
      | English  |
      | Español  |
      | Français |
      | Italiano |
      | 中文       |
