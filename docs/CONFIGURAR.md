# Ligar o sistema em produção

As chaves ficam só na Vercel e no GitHub. Nunca no código, em issue ou em conversa.
Para conferir o que já está ligado, abra `/api/saude` no site: cada item aparece como `true` ou `false`.

## 1. Banco (Neon, grátis)
1. Abra https://vercel.com/d-uvo-enterprise/brainleap-cadastro/stores
2. **Create Database** → **Neon** → plano **Free** → região **Washington, D.C. (iad1)**, a mesma do site.
3. Conecte ao projeto `brainleap-cadastro`. A Vercel cria a variável `DATABASE_URL` sozinha. As tabelas são criadas no primeiro acesso.

## 2. Login do doutor e e-mail
Em https://vercel.com/d-uvo-enterprise/brainleap-cadastro/settings/environment-variables, ambiente **Production**, tipo **Secret**:

| Nome | Valor |
|---|---|
| `ADMIN_USUARIO` | o usuário do doutor |
| `ADMIN_SENHA` | uma senha com 12 caracteres ou mais; menor que isso, o login fica desligado |
| `RESEND_API_KEY` | chave criada em https://resend.com/api-keys, permissão *Sending access* |
| `EMAIL_PARA` | quem recebe os cadastros no começo (vírgula separa vários) |

Depois, a lista de quem recebe é mudada no painel: **Área do doutor → Configurações**. Na primeira mudança, os endereços de `EMAIL_PARA` entram na lista e ela passa a valer no lugar da variável.

A secretária e outras pessoas entram com o próprio e-mail, em um acesso criado por um administrador na mesma tela, em **Quem entra no painel**. Cada e-mail e cada CPF só valem para uma pessoa. Quem esquece a senha pede um link na tela de login.

`ADMIN_USUARIO` e `ADMIN_SENHA` são o acesso principal, que sempre funciona. Essa senha só troca na Vercel, então "Esqueci minha senha" não vale para ela. Para o dia a dia, crie um acesso de administrador com e-mail.

O remetente é `noreply@duvoenterprise.com.br`, já verificado no Resend. Para usar o domínio da Brain Leap, verifique-o no Resend e crie `EMAIL_DE`.

## 3. E-mail do CI
Em https://github.com/CaduCondo/formularioPacientes/settings/secrets/actions, crie `RESEND_API_KEY` e `EMAIL_PARA`.

## 4. Pagamento no Square
O link `square.link/u/...` enviado é de **um pedido só, que já aparece como pago**: não serve para outros pacientes. O sistema cria um link para cada paciente. Quem tem acesso à conta do Square da Brain Leap precisa:

1. Entrar em https://developer.squareup.com/apps e criar um aplicativo (por exemplo, "Cadastro de pacientes").
2. Mudar para **Production** e copiar o **Access token** → variável `SQUARE_ACCESS_TOKEN`.
3. Em **Locations**, copiar o **Location ID** → `SQUARE_LOCATION_ID`.
4. Em **Webhooks → Subscriptions**, criar um aviso com o endereço `https://brainleap-cadastro.vercel.app/api/square/aviso` e os eventos `payment.created` e `payment.updated`. Copiar a **Signature key** → `SQUARE_WEBHOOK_KEY`.

O endereço do aviso precisa ser exatamente esse: ele entra na conta da assinatura. Se o site ganhar domínio próprio, crie `SITE_URL` com o novo endereço e atualize o aviso no Square.

Para testar sem dinheiro de verdade, use as chaves **Sandbox** e `SQUARE_URL=https://connect.squareupsandbox.com`.

Enquanto isso não estiver pronto, o paciente vê o botão do WhatsApp para combinar o pagamento, e o doutor marca "pago" na área dele.

## 5. Publicar de novo
Variável nova só vale no próximo deploy: em **Deployments**, no último de produção, **⋯ → Redeploy**.
