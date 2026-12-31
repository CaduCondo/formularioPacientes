# language: pt
Funcionalidade: Área do doutor
  Para consultar tudo de um paciente

  @sanity
  Cenário: Pesquisar um paciente e expandir as respostas
    Dado que existe um paciente com cadastro completo
    Quando eu entro na área do doutor
    E eu pesquiso esse paciente sem acento
    E eu clico no paciente
    Então vejo as respostas dos dois formulários
    Quando eu clico no botão "Marcar como pago"
    E eu clico no botão "Fechar"
    Então o paciente aparece como "Pago"

  @sanity
  Cenário: Lista de pacientes em colunas
    Dado que existe um paciente com outra condição, "Ataxia"
    Quando eu entro na área do doutor
    E eu pesquiso esse paciente sem acento
    Então a lista tem as colunas "Nome, E-mail, WhatsApp, Inclusão no seguinte trial, Qual condição?, Status/pagamento, Data de inclusão"
    E a linha do paciente mostra "Epilepsia, Outro", "Ataxia" e "Pagamento pendente"
    E a linha do paciente mostra a data de hoje como data de inclusão
    Quando eu clico no paciente
    E eu clico no botão "Fechar"
    Então a janela do paciente fecha

  @sanity
  Cenário: Ordenar a lista pelo cabeçalho
    Dado que existem três pacientes cadastrados fora da ordem alfabética
    Quando eu entro na área do doutor
    E eu pesquiso os três pacientes
    Então a lista está em ordem de "Data de inclusão" decrescente
    E cada cabeçalho ordena a lista na primeira vez e inverte na segunda
    E não há rolagem lateral

  Cenário: Testar as chaves do Square
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    Então vejo que as três chaves do Square estão configuradas
    Quando eu clico no botão "Testar as chaves"
    Então vejo "Tudo certo: o Square respondeu"

  Cenário: Senha errada
    Quando eu tento entrar com a senha errada
    Então vejo o aviso "Login ou senha incorretos."

  Cenário: Paciente não encontrado
    Quando eu entro na área do doutor
    E eu pesquiso por "zzz ninguem"
    Então vejo "Nenhum paciente encontrado"

  Cenário: HTML digitado pelo paciente aparece como texto
    Dado que existe um paciente com HTML nas respostas
    Quando eu entro na área do doutor
    E eu pesquiso esse paciente sem acento
    E eu clico no paciente
    Então o HTML aparece como texto e nada é executado

  Cenário: Sair encerra o acesso
    Quando eu entro na área do doutor
    E eu clico no botão "Sair"
    E eu recarrego a página
    Então vejo o formulário de login

  @sanity
  Cenário: Escolher quem recebe os cadastros
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu incluo um novo e-mail na lista
    Então o e-mail aparece na lista
    E o próximo cadastro também vai para esse e-mail
    Quando eu removo esse e-mail
    Então o e-mail não aparece mais na lista

  Cenário: E-mail inválido não entra na lista
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu tento incluir "sem-arroba" na lista
    Então vejo o aviso "Confira o e-mail. Exemplo: nome@exemplo.com"

  @sanity
  Cenário: Desligar uma forma de pagamento
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu desligo a forma de pagamento "Zelle"
    Então a página inicial e os termos não citam "Zelle"
    Quando eu volto às configurações e ligo a forma "Zelle"
    Então a página inicial e os termos citam "Zelle"

  @sanity
  Cenário: Criar o acesso da secretária
    Dado que existe um paciente com cadastro completo
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu clico no botão "Sair"
    E a secretária entra na área do doutor
    E eu pesquiso esse paciente sem acento
    E eu clico no paciente
    Então vejo as respostas dos dois formulários
    Mas não vejo os botões "Configurações" e "Marcar como pago"

  Cenário: Excluir o acesso da secretária
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu excluo o acesso da secretária
    E eu clico no botão "Sair"
    E a secretária tenta entrar
    Então vejo o aviso "Login ou senha incorretos."

  @sanity
  Cenário: Esqueci minha senha
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu clico no botão "Sair"
    E a secretária pede uma senha nova
    Então vejo "Se esse acesso existir"
    Quando a secretária abre o link do e-mail e cria a senha "outra-senha-de-teste"
    Então vejo "Senha criada. Entre com ela."
    E a secretária entra com a senha "outra-senha-de-teste"

  @sanity
  Cenário: Editar o cadastro pela linha da tabela
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu seleciono a linha da secretária
    E eu mudo o tipo de acesso para "Administrador" e salvo
    Então vejo "Cadastro salvo."
    E a linha da secretária mostra "Administrador"

  Cenário: Trocar a senha da secretária pela tabela
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu troco a senha da secretária para "outra-senha-de-teste"
    E eu clico no botão "Sair"
    Então a secretária entra com a senha "outra-senha-de-teste"

  Cenário: O mesmo CPF não entra duas vezes
    Quando eu entro na área do doutor
    E eu clico no botão "Configurações"
    E eu crio o acesso da secretária
    E eu tento criar outro acesso com o mesmo CPF
    Então vejo o aviso "Já existe um acesso com este CPF."
