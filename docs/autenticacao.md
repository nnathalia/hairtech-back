# Autenticação e permissões

Como funciona o login, as sessões, os perfis de acesso e as regras de senha.

← [Voltar ao README](../README.md)

## Como autenticar

A API usa **JWT (Bearer token)**.

1. Faça login em `POST /auth/login` com e-mail e senha.
2. Guarde o `accessToken` da resposta.
3. Envie o token no cabeçalho `Authorization` de todas as rotas protegidas:

```bash
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

- O token vale por `JWT_EXPIRES_IN` segundos (padrão: 24 horas). Com **"manter conectado"** (`"rememberMe": true` no login), vale por `JWT_REMEMBER_EXPIRES_IN` (padrão: 30 dias). A resposta do login informa a validade em `expiresIn`.
- Mesmo com "manter conectado", o token deixa de valer na hora no logout, na definição ou redefinição da senha, na inativação do usuário ou na troca do perfil dele (veja [Sessões](#sessões)).
- A cada requisição, a API confere no banco se o usuário segue ativo e qual é o perfil atual. Um usuário inativado perde o acesso na hora, mesmo com o token ainda válido.
- Rotas sem token, ou com token inválido ou expirado, respondem `401`.
- Rotas que exigem outro perfil respondem `403`.

### Sessões

Cada login gera um token próprio, então o mesmo usuário pode estar logado em vários dispositivos ao mesmo tempo (cada um é uma sessão). Uma sessão termina quando:

| Situação                                                                                                            | Sessões encerradas             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| O usuário faz [logout](endpoints.md#post-authlogout) (`POST /auth/logout`)                                          | Só a do dispositivo que saiu   |
| O administrador inativa o usuário (`PATCH /users/:id`)                                                              | Todas, em qualquer dispositivo |
| O administrador [troca o perfil](endpoints.md#troca-de-perfil) do usuário (`PATCH /users/:id` com `role`)          | Todas, em qualquer dispositivo |
| O usuário troca a própria senha (`POST /auth/change-password`)                                                      | Todas, menos a atual (que recebe um token novo) |
| O usuário define a senha no primeiro acesso ou a redefine (`POST /auth/first-access` e `POST /auth/reset-password`) | Todas, em qualquer dispositivo |
| O token expira (24 horas, ou 30 dias com "manter conectado")                                                        | Só a daquele token             |

Um token de uma sessão encerrada recebe `401` com a mensagem `"Sessão encerrada. Faça login novamente"`. O front-end deve tratar essa resposta levando o usuário de volta à tela de login. Reativar um usuário não traz de volta as sessões antigas.

> Tokens emitidos antes da versão com logout não têm o identificador de sessão e também recebem esse `401`. Basta fazer login de novo.

### Perfis e permissões

| Rota                                                                            | Pública |      Qualquer usuário logado      | `ADMIN` e `RECEPTIONIST` | Apenas `ADMIN` |
| ------------------------------------------------------------------------------- | :-----: | :-------------------------------: | :----------------------: | :------------: |
| `GET /health`                                                                   |    ✓    |                                   |                          |                |
| `POST /auth/login`                                                              |    ✓    |                                   |                          |                |
| `POST /auth/first-access`                                                       |    ✓    |                                   |                          |                |
| `POST /auth/forgot-password`                                                    |    ✓    |                                   |                          |                |
| `POST /auth/reset-password`                                                     |    ✓    |                                   |                          |                |
| `GET /auth/me`                                                                  |         |                 ✓                 |                          |                |
| `POST /auth/logout`                                                             |         |                 ✓                 |                          |                |
| `POST /auth/change-password`                                                    |         |       ✓ (só a própria senha)      |                          |                |
| `GET /customers` e `GET /customers/:id`                                         |         | ✓ (profissionais: só os próprios) |                          |                |
| `GET /customers/:id/history`                                                    |         | ✓ (profissionais: só os próprios) |                          |                |
| `POST /customers`, `PATCH` e `DELETE /customers/:id`                            |         |                                   |            ✓             |                |
| `GET /categories` e `GET /categories/:id`                                       |         |                 ✓                 |                          |                |
| `POST /categories`, `PATCH` e `DELETE /categories/:id`                          |         |                                   |                          |       ✓        |
| `GET /specialties` e `GET /specialties/:id`                                     |         |                 ✓                 |                          |                |
| `POST /specialties`, `PATCH` e `DELETE /specialties/:id`                        |         |                                   |                          |       ✓        |
| `/default-shift` (todas)                                                        |         |                                   |                          |       ✓        |
| `GET /services` e `GET /services/:id`                                           |         |                 ✓                 |                          |                |
| `POST /services`, `PATCH` e `DELETE /services/:id`                              |         |                                   |                          |       ✓        |
| `POST /appointments` e `PATCH /appointments/:id`                                |         |                                   |            ✓             |                |
| `GET /appointments`, `GET /appointments/:id` e `PATCH /appointments/:id/status` |         | ✓ (profissionais: só os próprios) |                          |                |
| `GET /appointments/available-slots`                                             |         |                                   |            ✓             |                |
| `GET /professionals`                                                            |         |                                   |            ✓             |                |
| `/professionals/me/work-schedule` (todas)                                       |         | Só `PROFESSIONAL` (a própria jornada) |                      |                |
| `/notifications` (todas)                                                        |         |        ✓ (só as próprias)         |                          |                |
| `/users` (todas, inclusive `POST /users/:id/first-access-link`)                 |         |                                   |                          |       ✓        |
| `GET /audit-logs`                                                               |         |                                   |                          |       ✓        |
| `GET /billing` e `GET /billing/report`                                          |         |                                   |                          |       ✓        |

Profissionais (`PROFESSIONAL`) consultam só os clientes dos próprios agendamentos (de qualquer status), para saber quem vão atender, e não podem cadastrar, editar nem excluir. Os demais clientes não aparecem na listagem e respondem `404` em `GET /customers/:id` e no histórico. Para os clientes que pode ver, o profissional consulta o histórico completo, com os atendimentos concluídos de todos os profissionais. Todo profissional tem uma ou mais especialidades e uma jornada de trabalho com um ou mais dias de atendimento, definidos pelo administrador no cadastro do usuário, que seguem o turno padrão do estabelecimento (veja [Usuários](endpoints.md#usuários)). Nos dias autorizados, o próprio profissional cadastra as faixas de horário em que atende, que valem no lugar do turno padrão; só ele mexe nelas (veja [Jornada de trabalho](endpoints.md#jornada-de-trabalho)). Categorias, especialidades e serviços formam o catálogo do salão: todos consultam, mas só o administrador gerencia. O [turno padrão](endpoints.md#turno-padrão) é uma configuração única do estabelecimento (uma ou mais faixas de horário) e só o administrador consulta e altera. Os demais veem as faixas do turno dentro da jornada do profissional.

Nos agendamentos, administradores e recepcionistas fazem tudo. Para escolher o profissional de um agendamento, os dois usam [`GET /professionals`](endpoints.md#get-professionals), que lista os profissionais ativos (com `serviceId`, só os que têm a especialidade do serviço); a recepcionista não acessa `/users`. Os horários disponíveis para agendar ([`GET /appointments/available-slots`](endpoints.md#get-appointmentsavailable-slots)) também são só de administradores e recepcionistas, que são quem agenda; o profissional recebe `403`. Profissionais veem só os próprios agendamentos e mudam o status deles para Em andamento, Concluído ou Não compareceu; não criam, editam, confirmam nem cancelam. O sistema marca Em andamento sozinho no horário de início de um agendamento confirmado, e qualquer perfil (o profissional, só nos próprios) também pode iniciá-lo manualmente, só no dia do agendamento (veja [Agendamentos](endpoints.md#agendamentos)).

Nas notificações, cada usuário, de qualquer perfil, vê e marca como lidas só as próprias (ninguém exclui notificações), e recebe só as ligadas ao seu perfil: o profissional, as dos próprios agendamentos; administradores e recepcionistas, os atendimentos concluídos e as faltas marcados pelos profissionais. Ninguém cria notificações pela API: elas são geradas pelo sistema (veja [Notificações](endpoints.md#notificações)).

O perfil de acesso de cada usuário é definido pelo administrador no cadastro e pode ser alterado depois em `PATCH /users/:id` (RN31; veja [Troca de perfil](endpoints.md#troca-de-perfil)). O administrador não pode alterar o próprio perfil, então sempre sobra pelo menos um administrador ativo. Um profissional só muda de perfil sem agendamentos futuros; ao deixar de ser `PROFESSIONAL`, ele sai da lista de [`GET /professionals`](endpoints.md#get-professionals), não recebe novos agendamentos nem as notificações de profissional, e as permissões passam a ser as do novo perfil. Quem passa a ser profissional precisa de especialidades e dias de atendimento (ou volta com o perfil profissional que já tinha). Quem é profissional é decidido pelo perfil (`role`) atual do usuário, não pela existência de um perfil profissional antigo.

A [auditoria](endpoints.md#auditoria) registra os acessos (login, logout, senha) e todas as alterações feitas nos módulos, com quem fez e quando. Só o administrador consulta.

A documentação interativa (`/docs` e `/docs/json`) é só de **administradores**. O login fica em `/docs/login`, com o e-mail e a senha do sistema, e segue as mesmas regras de `POST /auth/login` (bloqueio por tentativas, limite por IP e auditoria). Outros perfis recebem `403`. Em produção, ela só existe com `DOCS_ENABLED=true` (veja [Documentação da API](deploy.md#documentação-da-api)).

O [faturamento](endpoints.md#faturamento) (consulta e relatório em PDF) é só do administrador. Cada relatório gerado fica registrado na auditoria, com quem emitiu e o período.

### Fluxo de senha

Um usuário novo não recebe senha. O fluxo é:

1. O administrador cadastra o usuário em `POST /users`. A API envia para o e-mail dele um **link de primeiro acesso**, válido por **24 horas**.
2. O usuário abre o link, que leva à página `/definir-senha?token=...` do front-end, e define a própria senha, digitando-a duas vezes. O front-end envia o token e a senha para `POST /auth/first-access` (`password` e `confirmPassword`).
3. Se o e-mail não chegar ou o link expirar, o administrador reenvia em [`POST /users/:id/first-access-link`](endpoints.md#post-usersidfirst-access-link). Isso só vale enquanto o usuário não definiu a senha, e o link anterior deixa de valer.
4. Se esquecer a senha, o usuário pede um **link de recuperação** em `POST /auth/forgot-password`, válido por **30 minutos**. O link leva à página `/redefinir-senha?token=...`, e o front-end envia o token e a nova senha, também digitada duas vezes, para `POST /auth/reset-password` (`password` e `confirmPassword`).

Os tokens são de uso único, e pedir um novo token invalida os anteriores do mesmo tipo. Cada e-mail recebe no máximo **1 link de recuperação a cada 5 minutos**; os pedidos feitos antes disso têm a mesma resposta, mas não geram token, e o link já enviado continua valendo (veja [`POST /auth/forgot-password`](endpoints.md#post-authforgot-password)). Definir ou redefinir a senha também [encerra as sessões abertas](#sessões) do usuário.

5. Logado, o usuário pode trocar a própria senha em `POST /auth/change-password`, informando a atual e a nova duas vezes (`newPassword` e `confirmNewPassword`) (veja [`POST /auth/change-password`](endpoints.md#post-authchange-password)). Ele continua logado no dispositivo atual, com o token novo que vem na resposta, e as sessões nos outros dispositivos são encerradas.

O administrador **não define nem conhece** a senha de ninguém: `PATCH /users/:id` não aceita o campo `password`. A auditoria registra quando uma senha é definida ou trocada, mas nunca guarda a senha.

### Bloqueio de login

Após **5 tentativas de login malsucedidas** para o mesmo e-mail em **15 minutos**, novas tentativas com esse e-mail são recusadas com `429` por **15 minutos**, de qualquer dispositivo ou IP e mesmo com a senha certa. O bloqueio termina sozinho, e a mensagem diz quantos minutos faltam. Um login com sucesso zera a contagem, e definir a senha pelo link de primeiro acesso ou de recuperação encerra o bloqueio. Detalhes em [`POST /auth/login`](endpoints.md#post-authlogin).

### Limite de operações de senha

As senhas são guardadas e conferidas com **bcrypt** (custo 12), pelo pacote nativo `bcrypt`. Cada operação leva cerca de 0,2 s de CPU e roda no pool de threads do Node, fora da thread que atende as outras rotas: logins simultâneos não deixam o resto da API lento. A API define o pool com **16 threads** (variável [`UV_THREADPOOL_SIZE`](configuracao.md#variáveis-de-ambiente)).

Além dos limites por IP e do bloqueio por e-mail, existe um **limite global**: com **32 operações de senha** em andamento ao mesmo tempo, somando todos os usuários e IPs, as próximas são recusadas na hora com `429` e a mensagem `"Muitas operações de senha em andamento. Tente novamente em alguns segundos."`. Assim, um ataque vindo de muitos IPs não faz a fila (e a espera de quem está entrando) crescer sem limite. Esse `429` não conta como falha no [bloqueio de login](#bloqueio-de-login) e não traz `Retry-After`; o front-end pode tentar de novo depois de alguns segundos.

Vale para as rotas que calculam ou conferem senha: `POST /auth/login`, `POST /auth/change-password`, `POST /auth/first-access`, `POST /auth/reset-password` e `POST /users` (que gera a senha provisória). Os números que levaram a esses valores estão no [relatório do teste de carga](relatorio-teste-de-carga.md).

### Envio dos e-mails

Os links de primeiro acesso e de recuperação são enviados por e-mail (SMTP; veja [configuração de e-mail](configuracao.md#e-mail)). Os links apontam para o front-end, no endereço de [`FRONTEND_URL`](configuracao.md#variáveis-de-ambiente).

- **Primeiro acesso:** o e-mail sai depois que o cadastro é salvo, e a resposta de `POST /users` não espera o envio. Se o envio falhar, o cadastro continua salvo, a falha fica na auditoria e os administradores recebem uma [notificação](endpoints.md#notificações) para reenviar o link.
- **Recuperação de senha:** a resposta de `POST /auth/forgot-password` também não espera o envio, para que o tempo de resposta não revele quais e-mails existem. Uma falha fica no log e na auditoria, e o usuário pode pedir de novo depois de 5 minutos.
- **Desenvolvimento:** com `NODE_ENV=development`, a API também devolve o token na resposta (campo `firstAccessToken` de `POST /users` e campo `token` de `POST /auth/forgot-password`), para testar sem abrir o e-mail. Em produção esses campos não existem. Localmente, os e-mails ficam no [Mailpit](configuracao.md#execução-com-docker), em `http://localhost:8025`.

### Regras de senha

- Mínimo de **8 caracteres** (máximo de 72 bytes)
- Pelo menos **uma letra maiúscula**
- Pelo menos **uma letra minúscula**
- Pelo menos **um número**
- **Sem emojis**

Caracteres especiais e espaços são permitidos, mas não obrigatórios. Exemplos válidos: `Cabelo2026`, `Cabelo@2026`, `Ação#2026`, `Minha Senha 1`.

### Confirmação de senha

Toda rota que **define uma senha nova** exige que ela seja enviada duas vezes, e as duas precisam ser **exatamente iguais** (maiúsculas, minúsculas e espaços contam). A comparação é feita pela API; o front-end pode conferir antes, mas não substitui a validação da API.

| Rota                                                                  | Campo da senha | Campo da confirmação |
| --------------------------------------------------------------------- | -------------- | -------------------- |
| [`POST /auth/first-access`](endpoints.md#post-authfirst-access)       | `password`     | `confirmPassword`    |
| [`POST /auth/reset-password`](endpoints.md#post-authreset-password)   | `password`     | `confirmPassword`    |
| [`POST /auth/change-password`](endpoints.md#post-authchange-password) | `newPassword`  | `confirmNewPassword` |

- Confirmação diferente da senha: `400` com `"As senhas não conferem"`.
- Confirmação ausente ou vazia: `400` com `"A confirmação de senha é obrigatória"` (na troca de senha, `"A confirmação da nova senha é obrigatória"`). Se o campo nem for enviado, a lista de erros traz também `"... deve ser um texto"`, como nos outros campos obrigatórios.
- As [regras de senha](#regras-de-senha) são conferidas no campo da senha, não na confirmação.
- Na troca de senha, a confirmação se chama `confirmNewPassword` (e não `confirmPassword`) porque confirma a **nova** senha, nunca a atual (`currentPassword`). Um `confirmPassword` enviado nessa rota é descartado, como todo campo que a rota não conhece.
- O login (`POST /auth/login`) não pede confirmação.
