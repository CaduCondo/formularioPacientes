# language: pt
Funcionalidade: API protegida
  Para que dados de saúde não vazem

  @smoke @sanity
  Cenário: O sistema está no ar com banco
    Quando eu consulto a saúde do sistema
    Então a resposta é 200 e o banco está ligado

  @smoke @sanity
  Esquema do Cenário: Sem login ninguém lê pacientes
    Quando eu chamo "<metodo>" "<caminho>" sem login
    Então a resposta é 401

    Exemplos:
      | metodo | caminho                                                           |
      | GET    | /api/doutor/pacientes                                             |
      | GET    | /api/doutor/configuracoes                                         |
      | GET    | /api/doutor/pacientes/00000000-0000-0000-0000-000000000000        |

  @smoke
  Cenário: Aviso de pagamento falso é recusado
    Quando chega um aviso de pagamento sem assinatura válida
    Então a resposta é 403

  @smoke
  Cenário: Cabeçalhos de segurança
    Quando eu abro o endereço "/cadastro" pela API
    Então a página tem política de conteúdo e não aparece em buscadores

  Cenário: Cadastro inválido diz o que falta
    Quando eu envio um cadastro sem e-mail
    Então a resposta é 422 e o erro está no campo "email"
