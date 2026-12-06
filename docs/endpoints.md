# Rotas da API

Referência de todas as rotas, com parâmetros, exemplos de requisição e resposta e códigos de erro. Também descreve o padrão de erros, a paginação, os filtros e o rate limiting.

← [Voltar ao README](../README.md)

## Índice

| Recurso                                    | Rotas                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Saúde](#saúde)                            | [`GET /health`](#get-health)                                                                                                                                                                                                                                                                                    |
| [Autenticação](#endpoints-de-autenticação) | [`POST /auth/login`](#post-authlogin)<br>[`GET /auth/me`](#get-authme)<br>[`POST /auth/logout`](#post-authlogout)<br>[`POST /auth/change-password`](#post-authchange-password)<br>[`POST /auth/first-access`](#post-authfirst-access)<br>[`POST /auth/forgot-password`](#post-authforgot-password)<br>[`POST /auth/reset-password`](#post-authreset-password)                |
| [Usuários](#usuários)                      | [`POST /users`](#post-users)<br>[`GET /users`](#get-users)<br>[`PATCH /users/:id`](#patch-usersid)<br>[`DELETE /users/:id`](#delete-usersid)<br>[`POST /users/:id/first-access-link`](#post-usersidfirst-access-link)                                                                                                                                                                    |
| [Clientes](#clientes)                      | [`POST /customers`](#post-customers)<br>[`GET /customers`](#get-customers)<br>[`GET /customers/:id`](#get-customersid)<br>[`GET /customers/:id/history`](#get-customersidhistory)<br>[`PATCH /customers/:id`](#patch-customersid)<br>[`DELETE /customers/:id`](#delete-customersid)                                                                                        |
| [Categorias](#categorias)                  | [`POST /categories`](#post-categories)<br>[`GET /categories`](#get-categories)<br>[`GET /categories/:id`](#get-categoriesid)<br>[`PATCH /categories/:id`](#patch-categoriesid)<br>[`DELETE /categories/:id`](#delete-categoriesid)                                                                              |
| [Especialidades](#especialidades)          | [`POST /specialties`](#post-specialties)<br>[`GET /specialties`](#get-specialties)<br>[`GET /specialties/:id`](#get-specialtiesid)<br>[`PATCH /specialties/:id`](#patch-specialtiesid)<br>[`DELETE /specialties/:id`](#delete-specialtiesid)                                                                    |
| [Turno padrão](#turno-padrão)              | [`GET /default-shift`](#get-default-shift)<br>[`PUT /default-shift`](#put-default-shift) |
| [Profissionais](#profissionais)            | [`GET /professionals`](#get-professionals) |
| [Jornada de trabalho](#jornada-de-trabalho) | [`GET /professionals/me/work-schedule`](#get-professionalsmework-schedule)<br>[`PUT /professionals/me/work-schedule/:dayOfWeek`](#put-professionalsmework-scheduledayofweek) |
| [Serviços](#serviços)                      | [`POST /services`](#post-services)<br>[`GET /services`](#get-services)<br>[`GET /services/:id`](#get-servicesid)<br>[`PATCH /services/:id`](#patch-servicesid)<br>[`DELETE /services/:id`](#delete-servicesid)                                                                                                  |
| [Agendamentos](#agendamentos)              | [`POST /appointments`](#post-appointments)<br>[`GET /appointments`](#get-appointments)<br>[`GET /appointments/available-slots`](#get-appointmentsavailable-slots)<br>[`GET /appointments/:id`](#get-appointmentsid)<br>[`PATCH /appointments/:id`](#patch-appointmentsid)<br>[`PATCH /appointments/:id/status`](#patch-appointmentsidstatus)                                               |
| [Notificações](#notificações)              | [`GET /notifications`](#get-notifications)<br>[`GET /notifications/unread-count`](#get-notificationsunread-count)<br>[`PATCH /notifications/:id/read`](#patch-notificationsidread)<br>[`PATCH /notifications/read-all`](#patch-notificationsread-all) |
| [Auditoria](#auditoria)                    | [`GET /audit-logs`](#get-audit-logs)                                                                                                                                                                                                                                                                            |
| [Faturamento](#faturamento)                | [`GET /billing`](#get-billing)<br>[`GET /billing/report`](#get-billingreport)                                                                                                                                                                                                                                   |

Veja também: [padrão de erros](#padrão-de-erros) e [paginação, filtros e rate limiting](#paginação-filtros-e-rate-limiting).

## Referência de endpoints

URL base local: `http://localhost:3000`

> 🚧 **Em desenvolvimento:** a API ainda não está publicada, então não há URL de produção. Use o endereço local acima.

Os exemplos usam sempre os mesmos dados: a administradora `admin@exemplo.com` e a recepcionista **Ana Souza** (`ana.souza@exemplo.com`, id `7c9e6679-7425-40de-944b-e07fc1f90ae7`).

### Saúde

#### `GET /health`

Verifica se a API e o banco de dados estão funcionando. Rota pública.

**Parâmetros:** nenhum.

```bash
curl http://localhost:3000/health
```

**Resposta `200 OK`:**

```json
{
  "status": "ok",
  "uptime": 123.45,
  "timestamp": "2026-11-09T14:30:00.000Z",
  "database": {
    "status": "up",
    "latencyMs": 2
  }
}
```

| Campo                | Descrição                                    |
| -------------------- | -------------------------------------------- |
| `uptime`             | Tempo em segundos desde que a API subiu      |
| `database.latencyMs` | Tempo de resposta do banco, em milissegundos |

**Erros:**

| Status | Quando                                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------------------------- |
| `503`  | O banco está indisponível. O corpo tem o mesmo formato, com `"status": "error"` e `"database": { "status": "down" }`. |

---

### Endpoints de autenticação

#### `POST /auth/login`

Autentica com e-mail e senha e retorna o token de acesso. Rota pública.

**Body:**

| Campo        | Tipo    | Obrigatório | Descrição                                                                                |
| ------------ | ------- | ----------- | ---------------------------------------------------------------------------------------- |
| `email`      | string  | Sim         | E-mail do usuário                                                                        |
| `password`   | string  | Sim         | Senha                                                                                    |
| `rememberMe` | boolean | Não         | "Manter conectado". `true` gera um token de 30 dias em vez de 24 horas. Padrão: `false`. |

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@exemplo.com", "password": "Cabelo@2026", "rememberMe": true}'
```

**Resposta `200 OK`:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 2592000,
  "user": {
    "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
    "name": "Administrador",
    "email": "admin@exemplo.com",
    "role": "ADMIN",
    "active": true,
    "firstAccessPending": false,
    "professional": null
  }
}
```

| Campo       | Descrição                                                                                                                                            |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `expiresIn` | Validade do token em segundos: `86400` (24 horas) ou `2592000` (30 dias) com `rememberMe`                                                            |
| `user`      | O usuário logado, no mesmo formato de cada item de [`GET /users`](#get-users). Para profissionais, `professional` traz as especialidades e os dias de atendimento |

> Com "manter conectado", o front-end deve guardar o token de forma persistente (ex.: `localStorage`), para continuar logado depois de fechar o navegador. Sem ele, pode guardar só durante a sessão do navegador (ex.: `sessionStorage`).

**Erros:**

| Status | Quando                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------- |
| `400`  | E-mail ou senha em formato inválido, ou `rememberMe` que não seja booleano (`"Manter conectado inválido"`) |
| `401`  | E-mail ou senha incorretos, ou usuário inativo (`"E-mail ou senha inválidos"`)                             |
| `429`  | Mais de 5 tentativas por minuto do mesmo IP                                                                |
| `429`  | E-mail bloqueado após 5 falhas em 15 minutos (`"Muitas tentativas de login com este e-mail. Tente novamente em 15 minutos."`) |
| `429`  | Servidor com 32 operações de senha em andamento (`"Muitas operações de senha em andamento. Tente novamente em alguns segundos."`). Não conta como falha para o bloqueio; veja [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha) |

**Bloqueio por e-mail:** após **5 tentativas malsucedidas** para o mesmo e-mail em **15 minutos**, novas tentativas com esse e-mail são recusadas com `429` por **15 minutos**, mesmo com a senha certa. A mensagem diz quantos minutos faltam, e o bloqueio termina sozinho. A 5ª falha ainda recebe `401`; o bloqueio vale a partir da tentativa seguinte.

- Contam como falha a senha errada, o e-mail não cadastrado e o login de um usuário inativo, mesmo com a senha certa. Assim, nem a resposta nem o bloqueio revelam quais e-mails estão cadastrados, se a senha está certa ou se a conta está inativa.

> **Usuário inativo:** o login responde o mesmo `401` `"E-mail ou senha inválidos"` da senha errada. O front-end não consegue distinguir os dois casos; a mensagem para o usuário deve ser genérica (ex.: "E-mail ou senha inválidos. Se o problema continuar, procure o administrador do salão."). O motivo real fica no [log de auditoria](#auditoria) como `Login recusado` (`Usuário inativo`).
- Um login com sucesso zera a contagem. Definir a senha pelo link de [primeiro acesso](#post-authfirst-access) ou de [recuperação](#post-authreset-password) também encerra o bloqueio.
- O bloqueio é por e-mail, de qualquer IP, e se soma ao limite de 5 requisições por minuto por IP.
- A janela de 15 minutos começa na primeira falha e recomeça depois que vence (não é deslizante). Tentativas feitas durante o bloqueio não o prolongam.

---

#### `GET /auth/me`

Retorna os dados do usuário dono do token. Exige autenticação.

**Parâmetros:** nenhum.

```bash
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
  "name": "Administrador",
  "email": "admin@exemplo.com",
  "role": "ADMIN",
  "active": true,
  "firstAccessPending": false,
  "professional": null
}
```

Para um profissional, `professional` vem preenchido, no formato descrito em [Usuários](#usuários).

**Erros:**

| Status | Quando                                                                    |
| ------ | ------------------------------------------------------------------------- |
| `401`  | Token ausente, inválido ou expirado, sessão encerrada, ou usuário inativo |

---

#### `POST /auth/logout`

Encerra a sessão **deste dispositivo**: o token enviado deixa de valer na hora, mesmo antes de expirar. As sessões abertas em outros dispositivos continuam. Exige autenticação.

**Parâmetros:** nenhum. A sessão encerrada é a do token enviado no cabeçalho `Authorization`.

```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo. Depois disso, o front-end deve descartar o token guardado.

**Erros:**

| Status | Quando                                                                                                      |
| ------ | ----------------------------------------------------------------------------------------------------------- |
| `401`  | Token ausente, inválido ou expirado, ou sessão já encerrada (inclusive um segundo logout com o mesmo token) |

---

#### `POST /auth/change-password`

O usuário logado troca a **própria** senha, informando a atual e a nova **duas vezes** (`newPassword` e `confirmNewPassword`, que precisam ser iguais). Qualquer usuário logado, de qualquer perfil.

Ao trocar a senha, **a sessão atual continua**, mas com um **token novo**: a resposta traz o novo `accessToken`, e o token antigo deixa de valer na hora. O front-end deve **substituir o token guardado pelo novo** (no mesmo lugar onde guardava o antigo); se continuar usando o antigo, recebe `401` (`"Sessão encerrada. Faça login novamente"`). O token novo expira quando o antigo expiraria, então o "manter conectado" continua valendo.

As **outras sessões** do usuário (outros dispositivos) são encerradas, e os tokens pendentes de primeiro acesso e de recuperação de senha deixam de valer.

A [auditoria](#auditoria) registra que a senha foi alterada (ação `Alterar senha`), ou que a tentativa falhou por senha atual incorreta (`Alterar senha falhou`), mas **nunca guarda a senha antiga nem a nova**.

**Body:**

| Campo                | Tipo   | Obrigatório | Descrição                                                                                                                                     |
| -------------------- | ------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `currentPassword`    | string | Sim         | Senha atual                                                                                                                                   |
| `newPassword`        | string | Sim         | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha). Precisa ser diferente da atual                                    |
| `confirmNewPassword` | string | Sim         | Confirmação da nova senha: precisa ser exatamente igual a `newPassword` (veja a [confirmação de senha](autenticacao.md#confirmação-de-senha)) |

```bash
curl -X POST http://localhost:3000/auth/change-password \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"currentPassword": "Cabelo2026", "newPassword": "Tesoura2027", "confirmNewPassword": "Tesoura2027"}'
```

**Resposta `200 OK`:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 86100
}
```

| Campo         | Descrição                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------- |
| `accessToken` | Novo token desta sessão. Substitui o antigo, que deixa de valer                               |
| `expiresIn`   | Validade do novo token em segundos: o tempo que faltava para o token antigo expirar          |

**Erros:**

| Status | Quando                                                                                                                                            |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Campos ausentes ou inválidos, ou nova senha fora das regras (ex.: `"A senha deve ter pelo menos uma letra minúscula"`)                            |
| `400`  | Confirmação diferente da nova senha (`"As senhas não conferem"`), ou ausente ou vazia (`"A confirmação da nova senha é obrigatória"`)             |
| `400`  | Senha atual incorreta (`"Senha atual incorreta"`). É `400`, e não `401`, para o front-end não confundir com sessão encerrada e deslogar o usuário |
| `400`  | Nova senha igual à atual (`"A nova senha deve ser diferente da atual"`)                                                                           |
| `401`  | Token ausente, inválido ou expirado, sessão encerrada, ou usuário inativo                                                                         |
| `429`  | Mais de 5 tentativas por minuto                                                                                                                   |

**Resposta `400 Bad Request`** (confirmação diferente da nova senha):

```json
{
  "message": ["As senhas não conferem"],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

#### `POST /auth/first-access`

Define a senha no primeiro acesso, usando o token do link enviado por e-mail no cadastro (ou no [reenvio](#post-usersidfirst-access-link)). A senha é enviada **duas vezes** (`password` e `confirmPassword`, que precisam ser iguais). Rota pública.

O link do e-mail abre a página `/definir-senha?token=...` do front-end (endereço em [`FRONTEND_URL`](configuracao.md#variáveis-de-ambiente)), que lê o `token` da URL e chama esta rota com a senha escolhida.

**Body:**

| Campo             | Tipo   | Obrigatório | Descrição                                                                                                                             |
| ----------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `token`           | string | Sim         | Token de primeiro acesso (64 caracteres hexadecimais)                                                                                 |
| `password`        | string | Sim         | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha)                                                            |
| `confirmPassword` | string | Sim         | Confirmação da senha: precisa ser exatamente igual a `password` (veja a [confirmação de senha](autenticacao.md#confirmação-de-senha)) |

```bash
curl -X POST http://localhost:3000/auth/first-access \
  -H "Content-Type: application/json" \
  -d '{"token": "4f8a1c2e9b7d3a6f0e5c8b1d2a9f7e3c6b0d4a8e1f5c9b2d7a3e6f0c8b4d1a2e", "password": "Cabelo@2026", "confirmPassword": "Cabelo@2026"}'
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Senha fora das regras, ou token inválido, expirado ou já usado (`"Token inválido ou expirado"`)                             |
| `400`  | Confirmação diferente da senha (`"As senhas não conferem"`), ou ausente ou vazia (`"A confirmação de senha é obrigatória"`) |
| `429`  | Mais de 5 tentativas por minuto                                                                                             |

**Resposta `400 Bad Request`** (confirmação diferente da senha):

```json
{
  "message": ["As senhas não conferem"],
  "error": "Bad Request",
  "statusCode": 400
}
```

---

#### `POST /auth/forgot-password`

Solicita a recuperação de senha. Rota pública.

Envia para o e-mail do usuário um link de recuperação, válido por **30 minutos**. O link abre a página `/redefinir-senha?token=...` do front-end (endereço em [`FRONTEND_URL`](configuracao.md#variáveis-de-ambiente)), que lê o `token` da URL e chama [`POST /auth/reset-password`](#post-authreset-password).

A resposta é sempre a mesma, exista o e-mail ou não, para não revelar quais e-mails estão cadastrados. Usuários inativos não recebem link. A resposta não espera o envio do e-mail (assim o tempo de resposta também não revela nada): se o envio falhar, a falha fica no log e na auditoria, e o usuário pode pedir de novo depois do intervalo abaixo.

Cada e-mail recebe no máximo **1 link de recuperação a cada 5 minutos** (RF04-NF05), de qualquer IP. Um pedido feito menos de 5 minutos depois do anterior recebe a mesma resposta (`200 OK`, mesma mensagem), mas não gera um novo token: o link já enviado continua valendo. O pedido ignorado fica registrado na auditoria. Veja [rate limiting](#paginação-filtros-e-rate-limiting).

**Body:**

| Campo   | Tipo   | Obrigatório | Descrição         |
| ------- | ------ | ----------- | ----------------- |
| `email` | string | Sim         | E-mail do usuário |

```bash
curl -X POST http://localhost:3000/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "ana.souza@exemplo.com"}'
```

**Resposta `200 OK`:**

```json
{
  "message": "Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha."
}
```

> Com `NODE_ENV=development`, a resposta inclui também o campo `token` (quando o usuário existe, está ativo e um link novo foi gerado), para testar sem abrir o e-mail. Em produção esse campo não existe.

**Erros:**

| Status | Quando                            |
| ------ | --------------------------------- |
| `400`  | E-mail em formato inválido        |
| `429`  | Mais de 3 solicitações por minuto |

---

#### `POST /auth/reset-password`

Define uma nova senha usando o token de recuperação. A senha é enviada **duas vezes** (`password` e `confirmPassword`, que precisam ser iguais). Rota pública.

**Body:**

| Campo             | Tipo   | Obrigatório | Descrição                                                                                                                             |
| ----------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `token`           | string | Sim         | Token de recuperação (64 caracteres hexadecimais)                                                                                     |
| `password`        | string | Sim         | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha)                                                            |
| `confirmPassword` | string | Sim         | Confirmação da senha: precisa ser exatamente igual a `password` (veja a [confirmação de senha](autenticacao.md#confirmação-de-senha)) |

```bash
curl -X POST http://localhost:3000/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"token": "d2b6f0a4c8e1b5d9f3a7c0e4b8d2f6a1c5e9b3d7f0a4c8e2b6d1f5a9c3e7b0d4", "password": "Tesoura#2027", "confirmPassword": "Tesoura#2027"}'
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Senha fora das regras, ou token inválido, expirado ou já usado (`"Token inválido ou expirado"`)                             |
| `400`  | Confirmação diferente da senha (`"As senhas não conferem"`), ou ausente ou vazia (`"A confirmação de senha é obrigatória"`) |
| `429`  | Mais de 5 tentativas por minuto                                                                                             |

---

### Usuários

Todas as rotas de `/users` exigem autenticação com perfil **`ADMIN`**. Sem token, respondem `401`; com outro perfil, `403`.

**Primeiro acesso pendente:** todas as respostas de usuário (inclusive no login e em `GET /auth/me`) trazem `firstAccessPending`. Ele é `true` enquanto o usuário ainda não definiu a própria senha: todo usuário recém-cadastrado começa assim. Vira `false` quando ele define a senha pelo link de [primeiro acesso](#post-authfirst-access) (ou de [recuperação](#post-authreset-password)) e não volta a ser `true`. Use o campo para mostrar quem ainda não acessou o sistema e para exibir a ação de [reenviar o link de primeiro acesso](#post-usersidfirst-access-link), que só funciona com `firstAccessPending: true`.

**Profissionais:** um usuário com perfil `PROFESSIONAL` tem **uma ou mais especialidades** e uma **jornada de trabalho** com **um ou mais dias de atendimento**. Eles são enviados no campo `professional` do cadastro e voltam em todas as respostas de usuário (inclusive no login e em `GET /auth/me`):

| Campo de `professional` | Tipo             | Descrição                                                                                 |
| ----------------------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `id`                    | UUID             | ID do profissional. É diferente do ID do usuário                                          |
| `specialties`           | lista            | `id` e `name` de cada [especialidade](#especialidades), em ordem alfabética               |
| `workDays`              | lista de códigos | [Dias da semana](#dias-da-semana) em que atende, de segunda a domingo (ex.: `"MONDAY"`)   |
| `workSchedule`          | lista            | Jornada de trabalho: o horário de cada dia de atendimento, na mesma ordem. Campos abaixo |

**Campos de cada dia de `workSchedule`:**

| Campo          | Tipo    | Descrição                                                                                                                                   |
| -------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `dayOfWeek`    | string  | Código do dia (ex.: `"MONDAY"`). É o valor que o front envia                                                                               |
| `dayName`      | string  | Nome do dia em português, para exibir (ex.: `"Segunda-feira"`)                                                                             |
| `dayShortName` | string  | Nome curto em português, para exibir (ex.: `"Seg"`)                                                                                        |
| `defaultTimeRanges` | lista | Faixas do [turno padrão](#turno-padrão) do estabelecimento (`startTime` e `endTime`, `HH:MM`), em ordem. Valem quando o profissional não cadastrou faixas para o dia |
| `customHours`  | boolean | `true` quando o profissional cadastrou [faixas de horário](#jornada-de-trabalho) para o dia; `false` quando o dia segue o turno padrão     |
| `timeRanges`   | lista   | Faixas que valem no dia (`startTime` e `endTime`, `HH:MM`), em ordem: as do profissional ou, sem elas, as do turno padrão                 |
| `startTime`    | string  | Início da primeira faixa do dia, `HH:MM`                                                                                                    |
| `endTime`      | string  | Fim da última faixa do dia, `HH:MM`                                                                                                         |

Para `ADMIN` e `RECEPTIONIST`, `professional` é `null`.

**Como a jornada funciona:** no cadastro, cada dia marcado vira um dia de atendimento autorizado, que segue o [turno padrão](#turno-padrão) do estabelecimento (uma configuração única, com uma ou mais faixas). Enquanto o profissional não cadastrar faixas próprias para o dia, ele segue o turno: se o administrador editar as faixas do turno, todos os dias que o seguem mudam juntos. Quando o profissional cadastra faixas em [Jornada de trabalho](#jornada-de-trabalho), elas valem no lugar do turno (e não mudam quando o turno é editado).

> Um dia com faixas próprias mostra a "personalização" assim: `customHours: true`, `timeRanges` com as faixas (ex.: `08:00`–`12:00` e `13:00`–`18:00`) e `startTime`/`endTime` com o início da primeira e o fim da última. Para exibir os intervalos (o almoço, por exemplo), use `timeRanges`.

##### Dias da semana

A API segue a numeração da ISO 8601 (segunda é o primeiro dia) e representa os dias por códigos. O front envia sempre o **código**; as respostas da jornada trazem também os nomes em português, prontos para exibir.

| Código      | Nome          | Curto |
| ----------- | ------------- | ----- |
| `MONDAY`    | Segunda-feira | Seg   |
| `TUESDAY`   | Terça-feira   | Ter   |
| `WEDNESDAY` | Quarta-feira  | Qua   |
| `THURSDAY`  | Quinta-feira  | Qui   |
| `FRIDAY`    | Sexta-feira   | Sex   |
| `SATURDAY`  | Sábado        | Sáb   |
| `SUNDAY`    | Domingo       | Dom   |

#### `POST /users`

Cria um usuário e envia para o e-mail dele o **link de primeiro acesso**, válido por **24 horas**, para ele definir a senha (veja [`POST /auth/first-access`](#post-authfirst-access)). Para um profissional, as especialidades e a jornada de trabalho são salvas junto: se algo der errado, nada é salvo (nem o usuário).

O e-mail é enviado **depois** que o cadastro é salvo, e a resposta não espera o envio. Se o envio falhar, o cadastro continua salvo, a falha fica registrada na auditoria e **todos os administradores ativos** recebem uma [notificação](#notificações) `ERROR` para reenviar o link em [`POST /users/:id/first-access-link`](#post-usersidfirst-access-link).

**Body:**

| Campo          | Tipo   | Obrigatório            | Descrição                                                                                                                      |
| -------------- | ------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `name`         | string | Sim                    | De 2 a 120 caracteres. Apenas letras (com ou sem acento), espaços, hífen, apóstrofo e ponto. Espaços repetidos são unificados. |
| `email`        | string | Sim                    | E-mail válido, até 160 caracteres, sem acentos. É gravado em minúsculas.                                                       |
| `role`         | string | Sim                    | `ADMIN`, `RECEPTIONIST` ou `PROFESSIONAL`                                                                                      |
| `professional` | objeto | Só para `PROFESSIONAL` | Obrigatório no perfil `PROFESSIONAL` e proibido nos outros. Campos abaixo.                                                     |

**Campos de `professional`:**

| Campo            | Tipo             | Obrigatório | Regras                                                                                          |
| ---------------- | ---------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `specialtyIds`   | lista de UUIDs   | Sim         | De 1 a 50 IDs de [especialidades](#especialidades) existentes, sem repetir                      |
| `workDays`       | lista de códigos | Sim         | De 1 a 7 [dias da semana](#dias-da-semana), sem repetir (ex.: `["MONDAY", "TUESDAY"]`). Todos seguem o [turno padrão](#turno-padrão), que precisa estar configurado |

> O cadastro não pede turno: como o estabelecimento tem um único [turno padrão](#turno-padrão), todos os dias seguem ele. O antigo campo `defaultShiftId` não existe mais e, se enviado, é ignorado.

```bash
curl -X POST http://localhost:3000/users \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Ana Souza", "email": "ana.souza@exemplo.com", "role": "RECEPTIONIST"}'
```

**Resposta `201 Created`:**

```json
{
  "user": {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Ana Souza",
    "email": "ana.souza@exemplo.com",
    "role": "RECEPTIONIST",
    "active": true,
    "firstAccessPending": true,
    "professional": null
  },
  "firstAccessToken": "4f8a1c2e9b7d3a6f0e5c8b1d2a9f7e3c6b0d4a8e1f5c9b2d7a3e6f0c8b4d1a2e"
}
```

> O campo `firstAccessToken` só aparece com `NODE_ENV=development`, para testar o primeiro acesso sem abrir o e-mail. Em produção ele não existe: o token chega só pelo e-mail.

**Cadastro de um profissional:**

```bash
curl -X POST http://localhost:3000/users \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Kenji Kishimoto", "email": "kenji.kishimoto@exemplo.com", "role": "PROFESSIONAL", "professional": {"specialtyIds": ["6a3e1f8c-2b4d-4c7e-9a1f-3d5b7c9e2a4f", "8c2e4a6b-1d3f-4b5c-9e7a-2f4d6b8a0c1e"], "workDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]}}'
```

**Resposta `201 Created`:**

```json
{
  "user": {
    "id": "c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c",
    "name": "Kenji Kishimoto",
    "email": "kenji.kishimoto@exemplo.com",
    "role": "PROFESSIONAL",
    "active": true,
    "firstAccessPending": true,
    "professional": {
      "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a",
      "specialties": [
        { "id": "6a3e1f8c-2b4d-4c7e-9a1f-3d5b7c9e2a4f", "name": "Corte Feminino" },
        { "id": "8c2e4a6b-1d3f-4b5c-9e7a-2f4d6b8a0c1e", "name": "Tratamentos Capilares" }
      ],
      "workDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
      "workSchedule": [
        {
          "dayOfWeek": "MONDAY",
          "dayName": "Segunda-feira",
          "dayShortName": "Seg",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        },
        {
          "dayOfWeek": "TUESDAY",
          "dayName": "Terça-feira",
          "dayShortName": "Ter",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        },
        {
          "dayOfWeek": "WEDNESDAY",
          "dayName": "Quarta-feira",
          "dayShortName": "Qua",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        },
        {
          "dayOfWeek": "THURSDAY",
          "dayName": "Quinta-feira",
          "dayShortName": "Qui",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        },
        {
          "dayOfWeek": "FRIDAY",
          "dayName": "Sexta-feira",
          "dayShortName": "Sex",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        },
        {
          "dayOfWeek": "SATURDAY",
          "dayName": "Sábado",
          "dayShortName": "Sáb",
          "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "customHours": false,
          "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
          "startTime": "08:00",
          "endTime": "18:00"
        }
      ]
    }
  },
  "firstAccessToken": "4f8a1c2e9b7d3a6f0e5c8b1d2a9f7e3c6b0d4a8e1f5c9b2d7a3e6f0c8b4d1a2e"
}
```

**Erros:**

| Status | Quando                                                                                                                                                                           |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Campos inválidos (ex.: `"Nome com caracteres inválidos"`, `"E-mail inválido"`, `"Perfil inválido"`)                                                                              |
| `400`  | Perfil `PROFESSIONAL` sem `professional` (`"O perfil Profissional exige especialidades e dias de atendimento"`)                                             |
| `400`  | `professional` em outro perfil (`"Especialidades e dias de atendimento são só para usuários com perfil Profissional"`)                                                           |
| `400`  | Listas inválidas (ex.: `"Selecione ao menos uma especialidade"`, `"Há dias de atendimento repetidos"`) |
| `400`  | Dia da semana inválido (`"Dia de atendimento inválido"`). Os valores aceitos são `MONDAY`, `TUESDAY`, `WEDNESDAY`, `THURSDAY`, `FRIDAY`, `SATURDAY` e `SUNDAY` |
| `400`  | Especialidade inexistente (`"Uma ou mais especialidades informadas não existem"`) |
| `409`  | E-mail já cadastrado                                                                                                                                                             |
| `409`  | Profissional cadastrado antes de configurar o [turno padrão](#turno-padrão) (`"O turno padrão do salão ainda não foi configurado. Um administrador precisa configurá-lo antes de definir os dias de atendimento dos profissionais"`) |

---

#### `GET /users`

Lista os usuários em ordem alfabética de nome, com [paginação](#paginação-filtros-e-rate-limiting). Os profissionais vêm com as especialidades e a jornada de trabalho.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                    |
| --------- | ------- | ------ | ---------------------------- |
| `page`    | inteiro | `1`    | Página, a partir de 1        |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100 |

```bash
curl "http://localhost:3000/users?page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** os usuários da página em `data` e a paginação em `meta`. Uma página depois da última traz `data` vazio.

```json
{
  "data": [
    {
      "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
      "name": "Administrador",
      "email": "admin@exemplo.com",
      "role": "ADMIN",
      "active": true,
      "firstAccessPending": false,
      "professional": null
    },
    {
      "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
      "name": "Ana Souza",
      "email": "ana.souza@exemplo.com",
      "role": "RECEPTIONIST",
      "active": true,
      "firstAccessPending": false,
      "professional": null
    },
    {
      "id": "c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c",
      "name": "Kenji Kishimoto",
      "email": "kenji.kishimoto@exemplo.com",
      "role": "PROFESSIONAL",
      "active": true,
      "firstAccessPending": false,
      "professional": {
        "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a",
        "specialties": [
          { "id": "6a3e1f8c-2b4d-4c7e-9a1f-3d5b7c9e2a4f", "name": "Corte Feminino" },
          { "id": "8c2e4a6b-1d3f-4b5c-9e7a-2f4d6b8a0c1e", "name": "Tratamentos Capilares" }
        ],
        "workDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
        "workSchedule": [
          {
            "dayOfWeek": "MONDAY",
            "dayName": "Segunda-feira",
            "dayShortName": "Seg",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          },
          {
            "dayOfWeek": "TUESDAY",
            "dayName": "Terça-feira",
            "dayShortName": "Ter",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          },
          {
            "dayOfWeek": "WEDNESDAY",
            "dayName": "Quarta-feira",
            "dayShortName": "Qua",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          },
          {
            "dayOfWeek": "THURSDAY",
            "dayName": "Quinta-feira",
            "dayShortName": "Qui",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          },
          {
            "dayOfWeek": "FRIDAY",
            "dayName": "Sexta-feira",
            "dayShortName": "Sex",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          },
          {
            "dayOfWeek": "SATURDAY",
            "dayName": "Sábado",
            "dayShortName": "Sáb",
            "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "customHours": false,
            "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
            "startTime": "08:00",
            "endTime": "18:00"
          }
        ]
      }
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 3, "totalPages": 1 }
}
```

| Campo de `meta` | Descrição                          |
| --------------- | ---------------------------------- |
| `page`          | Página retornada                   |
| `limit`         | Itens por página                   |
| `total`         | Total de usuários                  |
| `totalPages`    | Total de páginas com esse `limit`  |

**Erros:**

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | Paginação inválida (ex.: `"O limite deve ser no máximo 100"`)   |

---

#### `PATCH /users/:id`

Edita o nome, o e-mail, o status, o perfil de acesso (`role`) e, para profissionais, as especialidades e os dias de atendimento. Envie só os campos que vão mudar; pelo menos um é obrigatório. A senha (`password`) não é editável: se for enviada, é ignorada. O administrador nunca define a senha de ninguém (veja o [fluxo de senha](autenticacao.md#fluxo-de-senha)).

- **Inativar** (`"active": false`) bloqueia o acesso na hora, encerra todas as sessões abertas do usuário (ele precisa fazer login de novo) e invalida os tokens pendentes de primeiro acesso e de recuperação de senha. Veja [Sessões](autenticacao.md#sessões). Os dados são mantidos, e o usuário pode ser reativado com `"active": true`.
- **Profissionais com agendamentos futuros não podem ser inativados:** se houver agendamentos `SCHEDULED` ou `CONFIRMED` ainda por acontecer, ou algum `IN_PROGRESS` cujo horário ainda não terminou, a resposta é `409`. A mensagem diz quantos são, e o campo `appointments` traz a relação completa deles, em ordem de data e horário (veja o [exemplo abaixo](#resposta-409-ao-inativar-profissional-com-agendamentos-futuros)), para a tela mostrar o que precisa ser cancelado ou transferido. Um `IN_PROGRESS` antigo, que já passou do fim e ninguém concluiu, não impede a inativação nem aparece na lista. Cancele ou transfira esses agendamentos para outro profissional (em [`PATCH /appointments/:id`](#patch-appointmentsid)) antes.
- **Trocar o perfil** (`role`, RN31): veja [Troca de perfil](#troca-de-perfil), mais abaixo.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do usuário |

**Body** (todos opcionais, pelo menos um):

| Campo          | Tipo    | Descrição                                                                                                                                                                                                 |
| -------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | string  | Mesmas regras do cadastro (`POST /users`)                                                                                                                                                                 |
| `email`        | string  | Mesmas regras do cadastro. Não pode pertencer a outro usuário.                                                                                                                                            |
| `active`       | boolean | `false` inativa e `true` reativa. Precisa ser booleano (`"false"` é recusado).                                                                                                                            |
| `role`         | string  | Novo perfil: `ADMIN`, `RECEPTIONIST` ou `PROFESSIONAL` (mesmos valores do cadastro). Enviar o perfil atual não muda nada. Regras em [Troca de perfil](#troca-de-perfil). |
| `professional` | objeto  | Só quando o perfil final é `PROFESSIONAL` (o atual ou o enviado em `role`); nos outros casos a resposta é `400`. Aceita `specialtyIds` e/ou `workDays`, com as mesmas regras do cadastro. **Cada lista enviada substitui a atual**: envie a seleção completa da tela, não só o que mudou. Ao mudar para `PROFESSIONAL` quem nunca foi profissional, as duas listas são obrigatórias. |

```bash
curl -X PATCH http://localhost:3000/users/7c9e6679-7425-40de-944b-e07fc1f90ae7 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Ana Souza Lima", "email": "ana.lima@exemplo.com"}'
```

**Resposta `200 OK`:**

```json
{
  "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "name": "Ana Souza Lima",
  "email": "ana.lima@exemplo.com",
  "role": "RECEPTIONIST",
  "active": true,
  "firstAccessPending": false,
  "professional": null
}
```

Outros exemplos de body:

```json
{ "active": false }
```

Trocar as especialidades de um profissional (os dias de atendimento continuam como estavam):

```json
{
  "professional": {
    "specialtyIds": ["9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f", "6a3e1f8c-2b4d-4c7e-9a1f-3d5b7c9e2a4f"]
  }
}
```

Resposta `200 OK`, com as especialidades em ordem alfabética:

```json
{
  "id": "c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c",
  "name": "Kenji Kishimoto",
  "email": "kenji.kishimoto@exemplo.com",
  "role": "PROFESSIONAL",
  "active": true,
  "firstAccessPending": false,
  "professional": {
    "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a",
    "specialties": [
      { "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f", "name": "Colorista" },
      { "id": "6a3e1f8c-2b4d-4c7e-9a1f-3d5b7c9e2a4f", "name": "Corte Feminino" }
    ],
    "workDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
    "workSchedule": [
      {
        "dayOfWeek": "MONDAY",
        "dayName": "Segunda-feira",
        "dayShortName": "Seg",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "TUESDAY",
        "dayName": "Terça-feira",
        "dayShortName": "Ter",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "WEDNESDAY",
        "dayName": "Quarta-feira",
        "dayShortName": "Qua",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "THURSDAY",
        "dayName": "Quinta-feira",
        "dayShortName": "Qui",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "FRIDAY",
        "dayName": "Sexta-feira",
        "dayShortName": "Sex",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "SATURDAY",
        "dayName": "Sábado",
        "dayShortName": "Sáb",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      }
    ]
  }
}
```

**Como a jornada muda na edição:**

- **`workDays`:** os dias retirados saem da jornada (com as faixas que o profissional tinha cadastrado neles); os que continuam ficam como estavam (inclusive com as faixas próprias, se tiverem); os dias novos seguem o [turno padrão](#turno-padrão) do estabelecimento (que precisa estar configurado; senão a resposta é `409`). O turno não é escolhido por profissional: para mudar o horário de todos, edite o turno padrão.
- **Agendamentos futuros são protegidos:** retirar um dia que tem agendamentos `SCHEDULED` ou `CONFIRMED` ainda por acontecer é recusado com `409`. A mensagem diz quantos são e qual é o primeiro; remarque ou cancele esses agendamentos e tente de novo.
- **Edições ao mesmo tempo:** duas edições do mesmo profissional rodam uma depois da outra, sem misturar os dados.

Trocar os dias de atendimento (as especialidades continuam como estavam). De terça a sábado nada muda; a segunda sai da jornada:

```json
{ "professional": { "workDays": ["TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] } }
```

##### Troca de perfil

O administrador pode alterar o perfil de acesso de outro usuário (RN31) enviando `role`:

- **O próprio perfil não pode ser alterado** (`400`). Assim sempre sobra pelo menos um administrador ativo.
- **Entre `ADMIN` e `RECEPTIONIST`:** basta enviar `role`.
- **Para `PROFESSIONAL`, quem nunca foi profissional:** envie também `professional` com `specialtyIds` **e** `workDays`, com as mesmas regras do cadastro em [`POST /users`](#post-users). O perfil profissional é criado junto com a troca: se algo der errado, nada é salvo. Os dias seguem o [turno padrão](#turno-padrão), que precisa estar configurado (`409` se não estiver).
- **Para `PROFESSIONAL`, quem já foi profissional:** o perfil profissional anterior volta como estava (mesmo `professional.id`, especialidades e jornada). `professional` é opcional; se enviado, altera as listas como em uma edição normal.
- **De `PROFESSIONAL` para outro perfil:** recusado com `409` enquanto houver agendamentos futuros, com a mesma regra da inativação (`SCHEDULED` ou `CONFIRMED` ainda por acontecer, ou `IN_PROGRESS` que ainda não terminou). Cancele ou transfira esses agendamentos antes. O perfil profissional não é apagado: os agendamentos antigos continuam apontando para ele, e o histórico do cliente e o faturamento continuam mostrando o nome. Mas o ex-profissional deixa de aparecer em [`GET /professionals`](#get-professionals), não recebe novos agendamentos, não tem horários em [`GET /appointments/available-slots`](#get-appointmentsavailable-slots) (os dois respondem `400` com `"O usuário informado não tem mais o perfil Profissional"`) e não recebe mais as notificações de profissional. Na resposta, `professional` passa a ser `null`.
- **`professional` com perfil final diferente de `PROFESSIONAL`** é recusado com `400`, inclusive junto com a troca.
- **Sessões:** a troca encerra todas as sessões abertas do usuário. Os tokens emitidos antes passam a responder `401` com `"Sessão encerrada. Faça login novamente"`, e ele entra de novo já com o novo perfil. Veja [Sessões](autenticacao.md#sessões).
- **Auditoria:** a entrada "Usuários / Editar" registra o perfil anterior e o novo, ex.: `Alterou perfil de "Ana Souza". Perfil mudou de Recepcionista para Profissional.`, com a Ana em `target` (`"id": "7c9e6679-7425-40de-944b-e07fc1f90ae7"`).

Mudar uma recepcionista que nunca foi profissional para profissional:

```bash
curl -X PATCH http://localhost:3000/users/7c9e6679-7425-40de-944b-e07fc1f90ae7 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"role": "PROFESSIONAL", "professional": {"specialtyIds": ["9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f"], "workDays": ["MONDAY", "TUESDAY"]}}'
```

**Resposta `200 OK`:**

```json
{
  "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "name": "Ana Souza",
  "email": "ana.souza@exemplo.com",
  "role": "PROFESSIONAL",
  "active": true,
  "firstAccessPending": false,
  "professional": {
    "id": "9cea9eb3-8a92-49fb-8dd3-c81de9071291",
    "specialties": [{ "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f", "name": "Colorista" }],
    "workDays": ["MONDAY", "TUESDAY"],
    "workSchedule": [
      {
        "dayOfWeek": "MONDAY",
        "dayName": "Segunda-feira",
        "dayShortName": "Seg",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      },
      {
        "dayOfWeek": "TUESDAY",
        "dayName": "Terça-feira",
        "dayShortName": "Ter",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      }
    ]
  }
}
```

Voltar para recepcionista (sem agendamentos futuros). Depois disso, `{"role": "PROFESSIONAL"}` sem `professional` traz de volta o perfil profissional acima, com o mesmo `id`:

```bash
curl -X PATCH http://localhost:3000/users/7c9e6679-7425-40de-944b-e07fc1f90ae7 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"role": "RECEPTIONIST"}'
```

**Resposta `200 OK`:**

```json
{
  "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "name": "Ana Souza",
  "email": "ana.souza@exemplo.com",
  "role": "RECEPTIONIST",
  "active": true,
  "firstAccessPending": false,
  "professional": null
}
```

Com um agendamento futuro, a mesma troca responde **`409 Conflict`**, com a relação dos agendamentos em `appointments` (mesmos campos do [409 da inativação](#resposta-409-ao-inativar-profissional-com-agendamentos-futuros)):

```json
{
  "message": "Este profissional tem 1 agendamento futuro (Agendado, Confirmado ou Em andamento) e não pode deixar o perfil Profissional. Cancele ou transfira esses agendamentos antes.",
  "error": "Conflict",
  "statusCode": 409,
  "appointments": [
    {
      "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
      "date": "2026-12-07",
      "startTime": "10:00",
      "status": "SCHEDULED",
      "customer": { "name": "Mariana Costa" },
      "service": { "name": "Coloração completa" }
    }
  ]
}
```

**Erros:**

| Status | Quando                                                                                                                                                           |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos (ex.: `"Status inválido"`, `"Perfil inválido"`), nenhum campo enviado (`"Informe ao menos um campo para atualizar"`), ou tentativa de inativar a própria conta |
| `400`  | Tentativa de alterar o próprio perfil (`"Você não pode alterar o seu próprio perfil de acesso"`) |
| `400`  | `professional` quando o perfil final não é `PROFESSIONAL` (`"Especialidades e dias de atendimento são só para usuários com perfil Profissional"`) ou especialidade inexistente (mesmas mensagens de `POST /users`) |
| `400`  | Mudança para `PROFESSIONAL` de quem nunca foi profissional sem `specialtyIds` e `workDays` (`"Para mudar o perfil para Profissional, informe as especialidades e os dias de atendimento"`) |
| `404`  | Usuário não encontrado                                                                                                                                           |
| `409`  | O e-mail já pertence a outro usuário                                                                                                                             |
| `409`  | Dias novos antes de configurar o [turno padrão](#turno-padrão) (`"O turno padrão do salão ainda não foi configurado. Um administrador precisa configurá-lo antes de definir os dias de atendimento dos profissionais"`) |
| `409`  | Dia retirado com agendamentos futuros, ex.: `"Existe 1 agendamento futuro que ficaria fora da jornada do profissional (o primeiro em 07/12/2026 às 16:00). Remarque ou cancele antes de alterar a jornada."` (com a relação dos agendamentos em `appointments`, veja [Resposta 409 quando a jornada deixaria agendamentos de fora](#resposta-409-quando-a-jornada-deixaria-agendamentos-de-fora)) |
| `409`  | Profissional com agendamentos futuros sendo inativado, ex.: `"Este profissional tem 2 agendamentos futuros (Agendado, Confirmado ou Em andamento) e não pode ser inativado. Cancele ou transfira esses agendamentos antes."`, com a relação dos agendamentos em `appointments` (veja abaixo) |
| `409`  | Profissional com agendamentos futuros mudando de perfil, ex.: `"Este profissional tem 1 agendamento futuro (Agendado, Confirmado ou Em andamento) e não pode deixar o perfil Profissional. Cancele ou transfira esses agendamentos antes."`, também com `appointments` |
| `409`  | Mudança para `PROFESSIONAL` (sem perfil profissional anterior) antes de configurar o [turno padrão](#turno-padrão) (mesma mensagem dos dias novos) |
| `409`  | Outra pessoa salvou os mesmos dados ao mesmo tempo (`"Os dados foram alterados por outra pessoa ao mesmo tempo. Tente de novo"`) |

##### Resposta `409` ao inativar profissional com agendamentos futuros

```bash
curl -X PATCH http://localhost:3000/users/c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"active": false}'
```

```json
{
  "message": "Este profissional tem 2 agendamentos futuros (Agendado, Confirmado ou Em andamento) e não pode ser inativado. Cancele ou transfira esses agendamentos antes.",
  "error": "Conflict",
  "statusCode": 409,
  "appointments": [
    {
      "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
      "date": "2026-12-07",
      "startTime": "09:00",
      "status": "CONFIRMED",
      "customer": { "name": "Mariana Costa" },
      "service": { "name": "Corte Feminino" }
    },
    {
      "id": "4e8a2c6f-9b1d-4f3a-8c5e-7d9b1f3a5c7e",
      "date": "2026-12-08",
      "startTime": "14:30",
      "status": "SCHEDULED",
      "customer": { "name": "Mariana Costa" },
      "service": { "name": "Coloração completa" }
    }
  ]
}
```

| Campo de `appointments[]` | Tipo   | Descrição                                                  |
| ------------------------- | ------ | ---------------------------------------------------------- |
| `id`                      | UUID   | ID do agendamento (para abrir, remarcar ou cancelar)       |
| `date`                    | string | `AAAA-MM-DD`                                               |
| `startTime`               | string | `HH:MM`                                                    |
| `status`                  | string | `SCHEDULED`, `CONFIRMED` ou `IN_PROGRESS`                  |
| `customer.name`           | string | Nome do cliente                                            |
| `service.name`            | string | Nome do serviço                                            |

A lista vem completa (não é paginada), e a contagem da mensagem é sempre igual ao tamanho dela. O `409` do dia retirado também traz `appointments`, com o nome do profissional em cada item (veja [Resposta 409 quando a jornada deixaria agendamentos de fora](#resposta-409-quando-a-jornada-deixaria-agendamentos-de-fora)). Os outros `409` desta rota continuam só com `message`, `error` e `statusCode`; verifique se `appointments` existe antes de usá-lo.

> O administrador pode editar o próprio nome e e-mail, mas não pode inativar a própria conta nem alterar o próprio perfil.

---

#### `DELETE /users/:id`

Exclui o usuário permanentemente, junto com os tokens dele e, se for profissional, as especialidades e a jornada de trabalho dele. **Não pode ser desfeito.**

Usuários com histórico ou agendamentos não podem ser excluídos. Nesse caso, inative o usuário com `PATCH /users/:id` e `"active": false`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do usuário |

```bash
curl -X DELETE http://localhost:3000/users/7c9e6679-7425-40de-944b-e07fc1f90ae7 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                               |
| ------ | ---------------------------------------------------- |
| `400`  | ID inválido, ou tentativa de excluir a própria conta |
| `404`  | Usuário não encontrado                               |
| `409`  | O usuário possui histórico ou agendamentos           |

---

#### `POST /users/:id/first-access-link`

Reenvia o link de primeiro acesso: gera um novo token, válido por **24 horas**, e o envia para o e-mail do usuário. **O link anterior deixa de valer.** Use quando o usuário não recebeu o e-mail, o link expirou ou o envio no cadastro falhou (os administradores recebem uma [notificação](#notificações) nesse caso).

Só vale para usuários **ativos** que **ainda não definiram a senha**, ou seja, com `"active": true` e [`"firstAccessPending": true`](#usuários) nas respostas de usuário. Quem já definiu a senha e a esqueceu usa [`POST /auth/forgot-password`](#post-authforgot-password).

Diferente do cadastro, esta rota **espera o envio**. Se o servidor de e-mail não responder ou recusar a mensagem, a resposta é `503` e nada muda: nenhum token novo é criado e o link anterior continua valendo.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do usuário |

**Body:** nenhum.

```bash
curl -X POST http://localhost:3000/users/7c9e6679-7425-40de-944b-e07fc1f90ae7/first-access-link   -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo. O e-mail foi aceito pelo servidor de e-mail.

**Erros:**

| Status | Quando |
| ------ | ------ |
| `400`  | ID inválido (`"ID inválido"`) |
| `404`  | Usuário não encontrado |
| `409`  | Usuário inativo (`"Usuário inativo. Ative o usuário antes de reenviar o link de primeiro acesso."`) |
| `409`  | O usuário já definiu a senha (`"Este usuário já definiu a senha. Para trocá-la, ele pode usar \"Esqueci minha senha\"."`) |
| `429`  | Mais de 5 reenvios por minuto |
| `503`  | O e-mail não pôde ser enviado (`"Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos."`). O link anterior continua valendo |

---

### Clientes

Todas as rotas de `/customers` exigem autenticação. Qualquer usuário logado pode consultar, mas `PROFESSIONAL` só vê os clientes dos próprios agendamentos; cadastrar, editar e excluir é só para `ADMIN` e `RECEPTIONIST` (os demais recebem `403`). Veja [Perfis e permissões](autenticacao.md#perfis-e-permissões).

Os exemplos usam a cliente **Mariana Costa** (id `2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74`, telefone `11987654321`).

**Campos do cliente:**

| Campo       | Tipo           | Obrigatório | Regras                                                                                                                                                                                  |
| ----------- | -------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`      | string         | Sim         | Mesmas regras do nome de usuário: de 2 a 120 caracteres, apenas letras, espaços, hífen, apóstrofo e ponto.                                                                              |
| `phone`     | string         | Sim         | Telefone brasileiro com DDD, fixo ou celular. Aceita formatos como `(11) 98765-4321` ou `+55 11 98765-4321` e é gravado **só com os dígitos** (`11987654321`). Único entre os clientes. |
| `birthDate` | string ou null | Não         | Formato `AAAA-MM-DD`, entre 1900 e hoje.                                                                                                                                                |
| `notes`     | string ou null | Não         | Observações livres, até 1000 caracteres.                                                                                                                                                |

> Como o telefone é gravado só com os dígitos, `(11) 98765-4321` e `11987654321` são o mesmo telefone e não podem ser cadastrados duas vezes. Cabe ao front-end formatar o número na exibição.

**Campos calculados pela API:** todas as respostas de cliente trazem também estes campos, que não são enviados no body:

| Campo       | Tipo           | Descrição                                                                                                                                                                                                                       |
| ----------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createdAt` | string         | Data e hora do cadastro (ISO 8601, UTC), para o "Cliente desde" (ex.: "Cliente desde fev 2026"). Clientes cadastrados antes deste campo existir trazem a data do primeiro agendamento ou, sem agendamentos, a data da atualização da API |
| `visits`    | número         | Quantidade de visitas: agendamentos **concluídos** (`COMPLETED`), os mesmos do [histórico](#get-customersidhistory). Igual a `summary.total` do histórico                                                                     |
| `lastVisit` | string ou null | Data (`AAAA-MM-DD`) da última visita concluída. `null` se o cliente nunca concluiu um atendimento                                                                                                                              |

As visitas contam os atendimentos de **todos os profissionais**, também para `PROFESSIONAL`, como no histórico. Agendamentos futuros, cancelados ou em que o cliente não compareceu não contam.

#### `POST /customers`

Cadastra um cliente. Apenas `ADMIN` e `RECEPTIONIST`.

**Body:** os [campos do cliente](#clientes).

```bash
curl -X POST http://localhost:3000/customers \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Mariana Costa", "phone": "(11) 98765-4321", "birthDate": "1990-05-17", "notes": "Prefere atendimento pela manhã."}'
```

**Resposta `201 Created`:** um cliente novo começa sem visitas.

```json
{
  "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
  "name": "Mariana Costa",
  "phone": "11987654321",
  "birthDate": "1990-05-17",
  "notes": "Prefere atendimento pela manhã.",
  "createdAt": "2026-02-10T13:25:00.000Z",
  "visits": 0,
  "lastVisit": null
}
```

**Erros:**

| Status | Quando                                                                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Campos inválidos (ex.: `"Telefone inválido. Informe DDD e número, ex.: (11) 98765-4321"`, `"Data de nascimento inválida. Use o formato AAAA-MM-DD"`) |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                                                               |
| `409`  | Telefone já cadastrado para outro cliente                                                                                                            |

---

#### `GET /customers`

Lista os clientes com paginação, busca opcional e ordem alfabética ou pela última visita. Cada cliente vem com os [campos calculados](#clientes) `createdAt`, `visits` e `lastVisit`. Qualquer usuário logado; `PROFESSIONAL` recebe só os clientes que têm pelo menos um agendamento com ele (de qualquer status), e `meta.total` conta só esses.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                                                                                                                                                                     |
| --------- | ------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`  | string  | —      | Parte do nome ou do telefone. No nome, ignora maiúsculas e acentos (`joao` encontra `João Conceição`). No telefone, ignora a formatação (`(11) 9876` encontra `11987654321`). |
| `sort`    | string  | `name` | `name`: ordem alfabética. `lastVisit`: última visita, da mais recente para a mais antiga; quem nunca concluiu uma visita vem no fim, em ordem alfabética ("Ordenar: Última visita") |
| `page`    | inteiro | `1`    | Página, a partir de 1                                                                                                                                                         |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100                                                                                                                                                  |

```bash
curl "http://localhost:3000/customers?search=mari&sort=lastVisit&page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
      "name": "Mariana Costa",
      "phone": "11987654321",
      "birthDate": "1990-05-17",
      "notes": "Prefere atendimento pela manhã.",
      "createdAt": "2026-02-10T13:25:00.000Z",
      "visits": 1,
      "lastVisit": "2026-11-20"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

| Campo de `meta` | Descrição                         |
| --------------- | --------------------------------- |
| `total`         | Total de clientes encontrados     |
| `totalPages`    | Total de páginas com esse `limit` |

**Erros:**

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | Parâmetros inválidos (ex.: `"O limite deve ser no máximo 100"`, `"Ordenação inválida"`; os valores aceitos são `name` e `lastVisit`) |

---

#### `GET /customers/:id`

Retorna os dados de um cliente, com `createdAt`, `visits` e `lastVisit` para o perfil ("Cliente desde fev 2026"). Qualquer usuário logado; `PROFESSIONAL` só vê os clientes que têm agendamento com ele.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do cliente |

```bash
curl http://localhost:3000/customers/2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
  "name": "Mariana Costa",
  "phone": "11987654321",
  "birthDate": "1990-05-17",
  "notes": "Prefere atendimento pela manhã.",
  "createdAt": "2026-02-10T13:25:00.000Z",
  "visits": 1,
  "lastVisit": "2026-11-20"
}
```

**Erros:**

| Status | Quando                                                                                   |
| ------ | ---------------------------------------------------------------------------------------- |
| `400`  | ID inválido                                                                              |
| `404`  | Cliente não encontrado, ou cliente sem agendamento com o profissional logado (`PROFESSIONAL`) |

---

#### `GET /customers/:id/history`

Histórico do cliente: os atendimentos **concluídos** (`COMPLETED`), do mais recente para o mais antigo, com paginação. Agendamentos em qualquer outro status (agendado, confirmado, em andamento, cancelado, não compareceu) não fazem parte do histórico.

Qualquer usuário logado. `PROFESSIONAL` só consulta clientes que têm agendamento com ele (os outros respondem `404`, como em [`GET /customers/:id`](#get-customersid)), mas vê o **histórico completo** desses clientes, com os atendimentos de todos os profissionais.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do cliente |

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                    |
| --------- | ------- | ------ | ---------------------------- |
| `page`    | inteiro | `1`    | Página, a partir de 1        |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100 |

```bash
curl "http://localhost:3000/customers/2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74/history?page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** os agendamentos no mesmo formato de [`GET /appointments`](#get-appointments), todos com `"status": "COMPLETED"`, e um resumo (`summary`) de **todo** o histórico, não só da página:

| Campo                | Tipo   | Descrição                                                                |
| -------------------- | ------ | ------------------------------------------------------------------------ |
| `summary.total`      | número | Total de atendimentos concluídos do cliente                              |
| `summary.totalValue` | número | Soma dos valores (`price`) desses atendimentos, com 2 casas decimais     |

```json
{
  "data": [
    {
      "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
      "customer": { "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74", "name": "Mariana Costa", "phone": "11987654321" },
      "service": { "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04", "name": "Coloração completa" },
      "professional": { "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a", "name": "Kenji Kishimoto" },
      "date": "2026-11-20",
      "startTime": "14:00",
      "endTime": "16:00",
      "durationMinutes": 120,
      "price": 250,
      "status": "COMPLETED",
      "notes": null
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 },
  "summary": { "total": 1, "totalValue": 250 }
}
```

Cliente sem atendimentos concluídos: `"data": []`, `"total": 0` e `"summary": { "total": 0, "totalValue": 0 }`.

**Erros:**

| Status | Quando                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------- |
| `400`  | ID inválido, ou paginação inválida (ex.: `"O limite deve ser no máximo 100"`)                  |
| `404`  | Cliente não encontrado, ou cliente sem agendamento com o profissional logado (`PROFESSIONAL`) |

---

#### `PATCH /customers/:id`

Edita os dados do cliente. Envie só os campos que vão mudar; pelo menos um é obrigatório. `birthDate` e `notes` aceitam `null` para apagar o valor. Apenas `ADMIN` e `RECEPTIONIST`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do cliente |

**Body:** qualquer um dos [campos do cliente](#clientes), todos opcionais.

```bash
curl -X PATCH http://localhost:3000/customers/2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"phone": "(11) 91234-5678", "notes": null}'
```

**Resposta `200 OK`:**

```json
{
  "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
  "name": "Mariana Costa",
  "phone": "11912345678",
  "birthDate": "1990-05-17",
  "notes": null,
  "createdAt": "2026-02-10T13:25:00.000Z",
  "visits": 1,
  "lastVisit": "2026-11-20"
}
```

**Erros:**

| Status | Quando                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos, ou nenhum campo enviado (`"Informe ao menos um campo para atualizar"`) |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                         |
| `404`  | Cliente não encontrado                                                                         |
| `409`  | Telefone já cadastrado para outro cliente                                                      |

---

#### `DELETE /customers/:id`

Exclui o cliente permanentemente. **Não pode ser desfeito.** Clientes com agendamentos (de qualquer status) não podem ser excluídos, e a mensagem do `409` diz quantos agendamentos impedem a exclusão. Apenas `ADMIN` e `RECEPTIONIST`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do cliente |

```bash
curl -X DELETE http://localhost:3000/customers/2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `400`  | ID inválido                                                                                                                    |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                                         |
| `404`  | Cliente não encontrado                                                                                                         |
| `409`  | O cliente tem agendamentos (`"Não é possível excluir este cliente porque existem registros vinculados: 3 agendamentos."`) |

---

### Categorias

Categorias de serviços do salão (ex.: Cabelo, Unhas & Pés, Barba). Todas as rotas de `/categories` exigem autenticação. Qualquer usuário logado pode consultar; cadastrar, editar e excluir é só para `ADMIN` (os demais recebem `403`).

Os exemplos usam a categoria **Cabelo** (id `4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63`).

**Campos da categoria:**

| Campo         | Tipo           | Obrigatório | Regras                                                                                                                                                           |
| ------------- | -------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | string         | Sim         | De 2 a 80 caracteres: letras (com ou sem acento), números, espaços e `& / - + . , ( )`, com ao menos uma letra. **Único**, sem diferenciar maiúsculas e acentos. |
| `description` | string ou null | Não         | Até 255 caracteres.                                                                                                                                              |

> Como o nome não diferencia maiúsculas nem acentos, "Cabelo", "cabelo" e "Cábelo" são o mesmo nome e não podem coexistir. O nome é gravado como foi digitado (espaços extras são removidos).

#### `POST /categories`

Cadastra uma categoria. Apenas `ADMIN`.

**Body:** os [campos da categoria](#categorias).

```bash
curl -X POST http://localhost:3000/categories \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Cabelo", "description": "Cortes, escovas, hidratação e coloração."}'
```

**Resposta `201 Created`:**

```json
{
  "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
  "name": "Cabelo",
  "description": "Cortes, escovas, hidratação e coloração."
}
```

**Erros:**

| Status | Quando                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| `400`  | Campos inválidos (ex.: `"Nome com caracteres inválidos"`, `"A descrição deve ter no máximo 255 caracteres"`) |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                     |
| `409`  | Já existe uma categoria com esse nome                                                                        |

---

#### `GET /categories`

Lista as categorias em ordem alfabética, com paginação e busca opcional. Qualquer usuário logado.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                                                                    |
| --------- | ------- | ------ | ---------------------------------------------------------------------------- |
| `search`  | string  | —      | Parte do nome, ignorando maiúsculas e acentos (`pes` encontra `Unhas & Pés`) |
| `page`    | inteiro | `1`    | Página, a partir de 1                                                        |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100                                                 |

```bash
curl "http://localhost:3000/categories?search=cab&page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
      "name": "Cabelo",
      "description": "Cortes, escovas, hidratação e coloração."
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

**Erros:**

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | Parâmetros inválidos (ex.: `"O limite deve ser no máximo 100"`) |

---

#### `GET /categories/:id`

Retorna os dados de uma categoria. Qualquer usuário logado.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição       |
| --------- | ---- | --------------- |
| `id`      | UUID | ID da categoria |

```bash
curl http://localhost:3000/categories/4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** mesmo formato da resposta de `POST /categories`.

**Erros:**

| Status | Quando                   |
| ------ | ------------------------ |
| `400`  | ID inválido              |
| `404`  | Categoria não encontrada |

---

#### `PATCH /categories/:id`

Edita a categoria. Envie só os campos que vão mudar; pelo menos um é obrigatório. `description` aceita `null` para apagar. Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição       |
| --------- | ---- | --------------- |
| `id`      | UUID | ID da categoria |

**Body:** qualquer um dos [campos da categoria](#categorias), todos opcionais.

```bash
curl -X PATCH http://localhost:3000/categories/4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Cabelo e Penteados", "description": null}'
```

**Resposta `200 OK`:**

```json
{
  "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
  "name": "Cabelo e Penteados",
  "description": null
}
```

> Mudar só as maiúsculas ou os acentos do próprio nome (ex.: "Cabelo" para "CABELO") é permitido.

**Erros:**

| Status | Quando                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos, ou nenhum campo enviado (`"Informe ao menos um campo para atualizar"`) |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                       |
| `404`  | Categoria não encontrada                                                                       |
| `409`  | Já existe outra categoria com esse nome                                                        |

---

#### `DELETE /categories/:id`

Exclui a categoria permanentemente. **Não pode ser desfeito.** Categorias com serviços vinculados não podem ser excluídas, e a mensagem do `409` diz quantos são e quais (até 5 nomes, em ordem alfabética, seguidos de "e mais N"). Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição       |
| --------- | ---- | --------------- |
| `id`      | UUID | ID da categoria |

```bash
curl -X DELETE http://localhost:3000/categories/4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                   |
| ------ | -------------------------------------------------------- |
| `400`  | ID inválido                                              |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`) |
| `404`  | Categoria não encontrada                                 |
| `409`  | A categoria tem serviços vinculados (`"Não é possível excluir esta categoria porque existem registros vinculados: 2 serviços (Coloração completa, Corte feminino)."`) |

### Especialidades

Especialidades dos profissionais do salão (ex.: Colorista, Manicure & Pedicure, Barbeiro). Todas as rotas de `/specialties` exigem autenticação. Qualquer usuário logado pode consultar; cadastrar, editar e excluir é só para `ADMIN` (os demais recebem `403`).

Os exemplos usam a especialidade **Colorista** (id `9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f`).

**Campos da especialidade:**

| Campo         | Tipo           | Obrigatório | Regras                                                                                                                                                           |
| ------------- | -------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`        | string         | Sim         | De 2 a 80 caracteres: letras (com ou sem acento), números, espaços e `& / - + . , ( )`, com ao menos uma letra. **Único**, sem diferenciar maiúsculas e acentos. |
| `description` | string ou null | Não         | Até 255 caracteres.                                                                                                                                              |

> Como o nome não diferencia maiúsculas nem acentos, "Colorista", "colorista" e "Colorísta" são o mesmo nome e não podem coexistir. O nome é gravado como foi digitado (espaços extras são removidos).

#### `POST /specialties`

Cadastra uma especialidade. Apenas `ADMIN`.

**Body:** os [campos da especialidade](#especialidades).

```bash
curl -X POST http://localhost:3000/specialties \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Colorista", "description": "Coloração, mechas, luzes e correção de cor."}'
```

**Resposta `201 Created`:**

```json
{
  "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
  "name": "Colorista",
  "description": "Coloração, mechas, luzes e correção de cor."
}
```

Sem `description`, a especialidade é criada com `"description": null`.

**Erros:**

| Status | Quando                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| `400`  | Campos inválidos (ex.: `"Nome com caracteres inválidos"`, `"A descrição deve ter no máximo 255 caracteres"`) |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                     |
| `409`  | Já existe uma especialidade com esse nome (`"Já existe uma especialidade com esse nome"`)                    |

---

#### `GET /specialties`

Lista as especialidades em ordem alfabética, com paginação e busca opcional. Qualquer usuário logado.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                                                                         |
| --------- | ------- | ------ | --------------------------------------------------------------------------------- |
| `search`  | string  | —      | Parte do nome, ignorando maiúsculas e acentos (`estetica` encontra `Esteticista`) |
| `page`    | inteiro | `1`    | Página, a partir de 1                                                             |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100                                                      |

```bash
curl "http://localhost:3000/specialties?search=color&page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
      "name": "Colorista",
      "description": "Coloração, mechas, luzes e correção de cor."
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

**Erros:**

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | Parâmetros inválidos (ex.: `"O limite deve ser no máximo 100"`) |

---

#### `GET /specialties/:id`

Retorna os dados de uma especialidade. Qualquer usuário logado.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição           |
| --------- | ---- | ------------------- |
| `id`      | UUID | ID da especialidade |

```bash
curl http://localhost:3000/specialties/9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** mesmo formato da resposta de `POST /specialties`.

**Erros:**

| Status | Quando                                                          |
| ------ | --------------------------------------------------------------- |
| `400`  | ID inválido (`"ID inválido"`)                                   |
| `404`  | Especialidade não encontrada (`"Especialidade não encontrada"`) |

---

#### `PATCH /specialties/:id`

Edita a especialidade. Envie só os campos que vão mudar; pelo menos um é obrigatório. `description` aceita `null` para apagar. Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição           |
| --------- | ---- | ------------------- |
| `id`      | UUID | ID da especialidade |

**Body:** qualquer um dos [campos da especialidade](#especialidades), todos opcionais.

```bash
curl -X PATCH http://localhost:3000/specialties/9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Colorista e Visagista", "description": null}'
```

**Resposta `200 OK`:**

```json
{
  "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
  "name": "Colorista e Visagista",
  "description": null
}
```

> Mudar só as maiúsculas ou os acentos do próprio nome (ex.: "Colorista" para "COLORISTA") é permitido.

**Erros:**

| Status | Quando                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos, ou nenhum campo enviado (`"Informe ao menos um campo para atualizar"`) |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                       |
| `404`  | Especialidade não encontrada                                                                   |
| `409`  | Já existe outra especialidade com esse nome                                                    |

---

#### `DELETE /specialties/:id`

Exclui a especialidade permanentemente. **Não pode ser desfeito.** Especialidades em uso (exigidas por algum serviço ou atribuídas a algum profissional) não podem ser excluídas, e a mensagem do `409` diz quantos serviços e profissionais a usam e quais (até 5 nomes de cada, em ordem alfabética, seguidos de "e mais N"). Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição           |
| --------- | ---- | ------------------- |
| `id`      | UUID | ID da especialidade |

```bash
curl -X DELETE http://localhost:3000/specialties/9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                   |
| ------ | ---------------------------------------------------------------------------------------- |
| `400`  | ID inválido                                                                              |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                 |
| `404`  | Especialidade não encontrada                                                             |
| `409`  | A especialidade está em uso (`"Não é possível excluir esta especialidade porque existem registros vinculados: 1 serviço (Coloração completa) e 1 profissional (Kenji Kishimoto)."`) |

### Turno padrão

O horário padrão da jornada de trabalho dos profissionais. É **uma configuração única do estabelecimento**, formada por uma ou mais faixas de horário: com duas faixas (ex.: 08:00–12:00 e 13:00–18:00) o turno representa o almoço. Todo dia de atendimento autorizado segue o turno padrão enquanto o profissional não cadastrar [faixas de horário próprias](#jornada-de-trabalho) para o dia (elas têm prioridade). Editar as faixas aqui muda, na hora, todos os dias que seguem o turno.

Como só existe um turno, ele não tem `id` nem nome, e o [cadastro do profissional](#post-users) não pede turno: os dias de atendimento passam a seguir o turno padrão automaticamente. As rotas de `/default-shift` são **apenas para `ADMIN`**, inclusive a consulta: sem token, respondem `401`; com outro perfil, `403`. Os demais perfis veem as faixas do turno dentro da jornada do profissional (`defaultTimeRanges` em `workSchedule`).

> **O turno padrão precisa estar configurado antes de cadastrar profissionais.** Enquanto ele não existir, cadastrar um profissional ou adicionar dias de atendimento responde `409`. Nos bancos que já tinham turnos, a migração mantém como turno do estabelecimento aquele usado pelo maior número de dias de atendimento; os dias que seguiam outro turno ficam com o horário dele como faixa própria, então nenhuma jornada muda.

#### `GET /default-shift`

Retorna as faixas do turno padrão, em ordem de início. Enquanto o turno não foi configurado, `timeRanges` vem vazio. Apenas `ADMIN`.

**Parâmetros:** nenhum.

```bash
curl http://localhost:3000/default-shift   -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** o turno Integral, das 08:00 às 18:00, usado nos exemplos de profissionais e agendamentos:

```json
{
  "timeRanges": [
    { "startTime": "08:00", "endTime": "18:00" }
  ]
}
```

**Erros:**

| Status | Quando                                                   |
| ------ | -------------------------------------------------------- |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`) |

---

#### `PUT /default-shift`

Configura o turno padrão: as faixas enviadas **substituem** as atuais (serve tanto para a primeira configuração quanto para as edições). As faixas podem vir em qualquer ordem: são guardadas e devolvidas em ordem de início. **As novas faixas valem na hora para todos os dias de jornada sem faixas próprias.** Se algum agendamento futuro (`SCHEDULED` ou `CONFIRMED`) desses dias deixar de caber inteiro em uma faixa, a alteração é recusada com `409`: remarque ou cancele esses agendamentos antes. Apenas `ADMIN`. Fica registrado na [auditoria](#auditoria).

**Body:**

| Campo                    | Tipo   | Obrigatório | Regras                                                                                                                |
| ------------------------ | ------ | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `timeRanges`             | lista  | Sim         | De 1 a 10 faixas, sem sobreposição: uma faixa pode começar exatamente quando a anterior termina                     |
| `timeRanges[].startTime` | string | Sim         | Início da faixa, `HH:MM` (24 horas)                                                                                   |
| `timeRanges[].endTime`   | string | Sim         | Fim da faixa, `HH:MM` (24 horas). Precisa ser depois do início: faixas que passam da meia-noite não são aceitas |

```bash
curl -X PUT http://localhost:3000/default-shift   -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."   -H "Content-Type: application/json"   -d '{"timeRanges": [{"startTime": "08:00", "endTime": "12:00"}, {"startTime": "13:00", "endTime": "18:00"}]}'
```

**Resposta `200 OK`:**

```json
{
  "timeRanges": [
    { "startTime": "08:00", "endTime": "12:00" },
    { "startTime": "13:00", "endTime": "18:00" }
  ]
}
```

**Erros:**

| Status | Quando                                                                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `400`  | Lista ausente ou vazia (`"Informe ao menos uma faixa de horário"`), mais de 10 faixas ou horário inválido (`"Horário inválido. Use o formato HH:MM (24 horas)"`)                                      |
| `400`  | Faixa que termina antes de começar (`"A faixa 18:00 às 08:00 termina antes de começar. O fim deve ser depois do início"`)                                                                             |
| `400`  | Faixas sobrepostas (`"As faixas 08:00 às 12:00 e 11:00 às 18:00 se sobrepõem. Uma faixa pode começar quando a anterior termina, mas não antes"`)                                                     |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                                                                                                               |
| `409`  | As novas faixas deixariam agendamentos futuros fora da jornada, ex.: `"Existe 1 agendamento futuro que ficaria fora da jornada do profissional (o primeiro em 02/12/2026 às 11:00). Remarque ou cancele antes de alterar a jornada."`, com a relação dos agendamentos em `appointments` (veja [abaixo](#resposta-409-quando-a-jornada-deixaria-agendamentos-de-fora)) |

#### Resposta 409 quando a jornada deixaria agendamentos de fora

Três alterações são recusadas enquanto houver agendamentos futuros (`SCHEDULED` ou `CONFIRMED` que ainda não começaram) que deixariam de caber inteiros numa faixa de horário do profissional: mudar o [turno padrão](#put-default-shift), mudar as [faixas de um dia](#put-professionalsmework-scheduledayofweek) e retirar um dia de atendimento em [`PATCH /users/:id`](#patch-usersid). Nada é alterado. A mensagem diz quantos são e qual é o primeiro, e o campo `appointments` traz **todos**, em ordem de data e horário, para a tela mostrar o que precisa ser remarcado ou cancelado antes.

Exemplo: o Kenji segue o turno padrão de 08:00–12:00 e 13:00–18:00 e tem a coloração da Mariana às 14:00. Mudar o turno padrão para só 08:00–12:00 responde:

```json
{
  "message": "Existe 1 agendamento futuro que ficaria fora da jornada do profissional (o primeiro em 18/12/2026 às 14:00). Remarque ou cancele antes de alterar a jornada.",
  "error": "Conflict",
  "statusCode": 409,
  "appointments": [
    {
      "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
      "date": "2026-12-18",
      "startTime": "14:00",
      "status": "SCHEDULED",
      "customer": { "name": "Mariana Costa" },
      "service": { "name": "Coloração completa" },
      "professional": { "name": "Kenji Kishimoto" }
    }
  ]
}
```

| Campo de cada item  | Tipo   | Descrição                                                             |
| ------------------- | ------ | --------------------------------------------------------------------- |
| `id`                | UUID   | ID do agendamento                                                     |
| `date`              | string | `AAAA-MM-DD`                                                          |
| `startTime`         | string | `HH:MM`                                                               |
| `status`            | string | `SCHEDULED` ou `CONFIRMED`                                            |
| `customer.name`     | string | Nome do cliente                                                       |
| `service.name`      | string | Nome do serviço                                                       |
| `professional.name` | string | Nome do profissional (no turno padrão, podem ser vários profissionais) |

A lista vem completa (não é paginada), e a contagem da mensagem é sempre igual ao tamanho dela.

### Profissionais

Lista os profissionais com quem o salão agenda atendimentos. É a rota que a recepção usa para escolher o profissional de um [agendamento](#agendamentos): o `id` de cada item é o `professionalId` de [`POST /appointments`](#post-appointments) e de [`GET /appointments/available-slots`](#get-appointmentsavailable-slots). Apenas `ADMIN` e `RECEPTIONIST`: sem token, responde `401`; com o perfil `PROFESSIONAL`, `403`. O cadastro e a edição dos profissionais continuam em [Usuários](#usuários), só para o administrador.

#### `GET /professionals`

Lista os profissionais **ativos** em ordem alfabética, com especialidades e jornada. Usuários inativos não aparecem. Não é paginado. Com `serviceId`, traz só os profissionais que têm a especialidade exigida pelo serviço, ou seja, os que podem ser escolhidos para agendá-lo. Apenas `ADMIN` e `RECEPTIONIST`.

**Parâmetros de query** (todos opcionais, podem ser combinados):

| Parâmetro     | Tipo   | Descrição                                                                                                   |
| ------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| `serviceId`   | UUID   | Só os profissionais com a especialidade exigida por este serviço. Aceita serviços inativos                  |
| `specialtyId` | UUID   | Só os profissionais com esta especialidade                                                                  |
| `search`      | string | Parte do nome, ignorando maiúsculas e acentos (`joao` encontra `João`). Até 120 caracteres                  |

```bash
curl "http://localhost:3000/professionals?serviceId=b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** uma lista; vazia quando ninguém atende aos filtros. No exemplo, só o Kenji tem a especialidade Colorista, exigida pela Coloração completa (`workSchedule` mostra só a segunda; os outros dias vêm no mesmo formato):

```json
[
  {
    "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a",
    "userId": "c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c",
    "name": "Kenji Kishimoto",
    "specialties": [{ "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f", "name": "Colorista" }],
    "workDays": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
    "workSchedule": [
      {
        "dayOfWeek": "MONDAY",
        "dayName": "Segunda-feira",
        "dayShortName": "Seg",
        "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "customHours": false,
        "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
        "startTime": "08:00",
        "endTime": "18:00"
      }
    ]
  }
]
```

| Campo          | Tipo   | Descrição                                                                                            |
| -------------- | ------ | ---------------------------------------------------------------------------------------------------- |
| `id`           | UUID   | ID do **perfil profissional**: use como `professionalId` nos agendamentos                            |
| `userId`       | UUID   | ID do usuário do profissional                                                                        |
| `name`         | string | Nome do profissional                                                                                 |
| `specialties`  | lista  | Especialidades (`id` e `name`), em ordem alfabética                                                  |
| `workDays`     | lista  | Dias de atendimento, de segunda a domingo                                                            |
| `workSchedule` | lista  | Horário de cada dia de atendimento, no mesmo formato de [`GET /professionals/me/work-schedule`](#get-professionalsmework-schedule) |

**Erros:**

| Status | Quando                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------- |
| `400`  | Parâmetro inválido (`"O serviço deve ser um ID (UUID) válido"`, `"A especialidade deve ser um ID (UUID) válido"`) |
| `400`  | O serviço informado não existe (`"O serviço informado não existe"`)                                     |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                   |

### Jornada de trabalho

O profissional logado consulta a própria jornada e cadastra as **faixas de horário** de cada dia de atendimento ("Minha Jornada de Trabalho"). Todas as rotas de `/professionals/me/work-schedule` são **apenas para `PROFESSIONAL`**: sem token, respondem `401`; com outro perfil, `403`.

**Quem decide o quê:**

- O **administrador** decide **em quais dias** o profissional atende, no [cadastro](#post-users) e na [edição](#patch-usersid) do usuário, e configura o [turno padrão](#turno-padrão) do estabelecimento, que vale para todos.
- O **profissional** decide **os horários** de cada um desses dias: uma ou mais faixas, como 08:00–12:00 e 13:00–18:00, deixando o almoço livre. Só nos dias autorizados pelo administrador.
- As faixas do profissional **têm prioridade** sobre o turno padrão. Um dia sem faixas segue o turno padrão (e acompanha as edições do turno).

**Regras das faixas:**

| Regra                                                                                                     | Erro                                                                                                                         |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| O dia é um dia de atendimento autorizado pelo administrador                                              | `400` `"Domingo não é um dia de atendimento autorizado pelo administrador. Só é possível cadastrar faixas nos dias da sua jornada"` |
| Cada faixa termina depois de começar, no mesmo dia (`HH:MM`, 24 horas)                                   | `400` `"A faixa 14:00 às 13:00 termina antes de começar. O fim deve ser depois do início"`                                  |
| As faixas do dia não se sobrepõem. Uma faixa pode começar exatamente quando a anterior termina          | `400` `"As faixas 08:00 às 12:00 e 11:00 às 13:00 se sobrepõem. Uma faixa pode começar quando a anterior termina, mas não antes"` |
| No máximo 10 faixas por dia                                                                               | `400` `"Informe no máximo 10 faixas de horário por dia"`                                                                    |
| Agendamentos futuros (`SCHEDULED` ou `CONFIRMED`) do dia continuam cabendo inteiros em uma das faixas    | `409` `"Existe 1 agendamento futuro que ficaria fora da jornada do profissional (o primeiro em 14/12/2026 às 13:00). Remarque ou cancele antes de alterar a jornada."` (com a relação dos agendamentos em `appointments`, veja [Resposta 409 quando a jornada deixaria agendamentos de fora](#resposta-409-quando-a-jornada-deixaria-agendamentos-de-fora)) |

> A sobreposição também é barrada pelo banco de dados. Um atendimento precisa caber inteiro em **uma** faixa: não pode atravessar o intervalo entre duas (veja as [regras do agendamento](#agendamentos)). Os horários oferecidos para agendar partem do início de cada faixa, de 30 em 30 minutos ([`GET /appointments/available-slots`](#get-appointmentsavailable-slots)).

#### `GET /professionals/me/work-schedule`

Retorna a jornada do profissional logado: os dias de atendimento autorizados, de segunda a domingo, cada um com as faixas que valem. Os campos de cada dia são os de [`workSchedule`](#usuários). Apenas `PROFESSIONAL`.

**Parâmetros:** nenhum.

```bash
curl http://localhost:3000/professionals/me/work-schedule \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** na segunda, o Kenji cadastrou faixas próprias; na terça, segue o turno Integral:

```json
[
  {
    "dayOfWeek": "MONDAY",
    "dayName": "Segunda-feira",
    "dayShortName": "Seg",
    "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
    "customHours": true,
    "timeRanges": [
      { "startTime": "08:00", "endTime": "12:00" },
      { "startTime": "13:00", "endTime": "18:00" }
    ],
    "startTime": "08:00",
    "endTime": "18:00"
  },
  {
    "dayOfWeek": "TUESDAY",
    "dayName": "Terça-feira",
    "dayShortName": "Ter",
    "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
    "customHours": false,
    "timeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
    "startTime": "08:00",
    "endTime": "18:00"
  }
]
```

**Erros:**

| Status | Quando                                                                          |
| ------ | ------------------------------------------------------------------------------- |
| `403`  | Usuário sem permissão (`ADMIN` ou `RECEPTIONIST`)                                |
| `404`  | O usuário não tem perfil profissional (`"Perfil profissional não encontrado"`)  |

---

#### `PUT /professionals/me/work-schedule/:dayOfWeek`

Substitui as faixas de horário de um dia de atendimento do profissional logado. As faixas enviadas valem no lugar do turno padrão; **uma lista vazia** apaga as faixas e o dia volta a seguir o turno padrão (que precisa estar configurado; senão a resposta é `409`). As faixas podem vir em qualquer ordem: são guardadas e devolvidas em ordem de início. Apenas `PROFESSIONAL`. Fica registrado na [auditoria](#auditoria).

**Parâmetros de rota:**

| Parâmetro   | Tipo   | Descrição                                                            |
| ----------- | ------ | -------------------------------------------------------------------- |
| `dayOfWeek` | string | [Código do dia](#dias-da-semana) (`MONDAY` ... `SUNDAY`)             |

**Body:**

| Campo                    | Tipo   | Obrigatório | Descrição                                                            |
| ------------------------ | ------ | ----------- | -------------------------------------------------------------------- |
| `timeRanges`             | lista  | Sim         | Faixas do dia (de 0 a 10). Lista vazia: o dia volta ao turno padrão |
| `timeRanges[].startTime` | string | Sim         | Início, `HH:MM` (24 horas)                                           |
| `timeRanges[].endTime`   | string | Sim         | Fim, `HH:MM` (24 horas). Precisa ser depois do início                |

```bash
curl -X PUT http://localhost:3000/professionals/me/work-schedule/MONDAY \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"timeRanges": [{"startTime": "08:00", "endTime": "12:00"}, {"startTime": "13:00", "endTime": "18:00"}]}'
```

**Resposta `200 OK`:** o dia, como fica:

```json
{
  "dayOfWeek": "MONDAY",
  "dayName": "Segunda-feira",
  "dayShortName": "Seg",
  "defaultTimeRanges": [{ "startTime": "08:00", "endTime": "18:00" }],
  "customHours": true,
  "timeRanges": [
    { "startTime": "08:00", "endTime": "12:00" },
    { "startTime": "13:00", "endTime": "18:00" }
  ],
  "startTime": "08:00",
  "endTime": "18:00"
}
```

Voltar ao turno padrão:

```bash
curl -X PUT http://localhost:3000/professionals/me/work-schedule/MONDAY \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"timeRanges": []}'
```

A resposta traz `customHours: false` e `timeRanges` com as faixas do turno padrão (iguais a `defaultTimeRanges`; no exemplo, `[{ "startTime": "08:00", "endTime": "18:00" }]`).

**Erros:**

| Status | Quando                                                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Dia ou campos inválidos (ex.: `"Horário inválido. Use o formato HH:MM (24 horas)"`), `timeRanges` ausente, ou uma das [regras das faixas](#jornada-de-trabalho) |
| `403`  | Usuário sem permissão (`ADMIN` ou `RECEPTIONIST`)                                                                                                       |
| `404`  | O usuário não tem perfil profissional (`"Perfil profissional não encontrado"`)                                                                         |
| `409`  | Algum agendamento futuro do dia ficaria fora das novas faixas                                                                                           |

### Serviços

Serviços oferecidos pelo salão (ex.: Coloração completa, Corte masculino, Manicure). Cada serviço pertence a **uma** [categoria](#categorias) e exige **uma** [especialidade](#especialidades). Todas as rotas de `/services` exigem autenticação. Qualquer usuário logado pode consultar; cadastrar, editar e excluir é só para `ADMIN` (os demais recebem `403`).

Os exemplos usam o serviço **Coloração completa** (id `b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04`), da categoria **Cabelo** (id `4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63`) e da especialidade **Colorista** (id `9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f`).

**Campos do serviço (body):**

| Campo             | Tipo    | Obrigatório | Regras                                                                                                                                                            |
| ----------------- | ------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`            | string  | Sim         | De 2 a 120 caracteres: letras (com ou sem acento), números, espaços e `& / - + . , ( )`, com ao menos uma letra. **Único**, sem diferenciar maiúsculas e acentos. |
| `categoryId`      | UUID    | Sim         | ID de uma categoria existente                                                                                                                                     |
| `specialtyId`     | UUID    | Sim         | ID de uma especialidade existente                                                                                                                                 |
| `durationMinutes` | inteiro | Sim         | Duração em minutos, de 1 a 1440                                                                                                                                   |
| `price`           | número  | Sim         | Preço em reais, de 0 a 99999999.99, com até 2 casas decimais. Envie como número (`89.9`), não como texto                                                          |
| `active`          | boolean | Não         | Padrão `true`. `false` deixa o serviço inativo                                                                                                                    |

**Resposta:** o serviço vem com o id e o nome da categoria e da especialidade, em `category` e `specialty`:

| Campo             | Tipo    | Descrição                                            |
| ----------------- | ------- | ---------------------------------------------------- |
| `id`              | UUID    | ID do serviço                                        |
| `name`            | string  | Nome do serviço                                      |
| `category`        | objeto  | `id` e `name` da categoria                           |
| `specialty`       | objeto  | `id` e `name` da especialidade                       |
| `durationMinutes` | inteiro | Duração em minutos                                   |
| `price`           | número  | Preço em reais (`250`, `39.9`): formate no front-end |
| `active`          | boolean | `true` se o serviço está ativo                       |

> Como o nome não diferencia maiúsculas nem acentos, "Coloração completa" e "coloracao completa" são o mesmo nome e não podem coexistir.

#### `POST /services`

Cadastra um serviço. Apenas `ADMIN`.

**Body:** os [campos do serviço](#serviços).

```bash
curl -X POST http://localhost:3000/services \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Coloração completa", "categoryId": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63", "specialtyId": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f", "durationMinutes": 120, "price": 250}'
```

**Resposta `201 Created`:**

```json
{
  "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04",
  "name": "Coloração completa",
  "category": {
    "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
    "name": "Cabelo"
  },
  "specialty": {
    "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
    "name": "Colorista"
  },
  "durationMinutes": 120,
  "price": 250,
  "active": true
}
```

**Erros:**

| Status | Quando                                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `400`  | Campos inválidos (ex.: `"A duração deve ser de pelo menos 1 minuto"`, `"O preço deve ser um número com até 2 casas decimais"`) |
| `400`  | Categoria ou especialidade inexistente (`"A categoria informada não existe"` ou `"A especialidade informada não existe"`)      |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                                       |
| `409`  | Já existe um serviço com esse nome (`"Já existe um serviço com esse nome"`)                                                    |

---

#### `GET /services`

Lista os serviços em ordem alfabética, com paginação, busca e filtros opcionais. Qualquer usuário logado.

**Parâmetros de query:**

| Parâmetro     | Tipo    | Padrão | Descrição                                                                        |
| ------------- | ------- | ------ | -------------------------------------------------------------------------------- |
| `search`      | string  | —      | Parte do nome, ignorando maiúsculas e acentos (`coloracao` encontra `Coloração`) |
| `categoryId`  | UUID    | —      | Só os serviços desta categoria                                                   |
| `specialtyId` | UUID    | —      | Só os serviços desta especialidade                                               |
| `active`      | boolean | —      | `true`: só os ativos. `false`: só os inativos. Sem o parâmetro: todos            |
| `page`        | inteiro | `1`    | Página, a partir de 1                                                            |
| `limit`       | inteiro | `20`   | Itens por página, de 1 a 100                                                     |

```bash
curl "http://localhost:3000/services?search=coloracao&categoryId=4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63&active=true&page=1&limit=20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04",
      "name": "Coloração completa",
      "category": {
        "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
        "name": "Cabelo"
      },
      "specialty": {
        "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
        "name": "Colorista"
      },
      "durationMinutes": 120,
      "price": 250,
      "active": true
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "totalPages": 1
  }
}
```

**Erros:**

| Status | Quando                                                                                                               |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| `400`  | Parâmetros inválidos (ex.: `"Filtro de status inválido"`, `"A categoria deve ser um ID (UUID) válido"`) |

---

#### `GET /services/:id`

Retorna os dados de um serviço. Qualquer usuário logado.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do serviço |

```bash
curl http://localhost:3000/services/b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** mesmo formato da resposta de `POST /services`.

**Erros:**

| Status | Quando                                              |
| ------ | --------------------------------------------------- |
| `400`  | ID inválido (`"ID inválido"`)                       |
| `404`  | Serviço não encontrado (`"Serviço não encontrado"`) |

---

#### `PATCH /services/:id`

Edita o serviço. Envie só os campos que vão mudar; pelo menos um é obrigatório. Para tirar um serviço de uso sem excluí-lo, envie `"active": false`. Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do serviço |

**Body:** qualquer um dos [campos do serviço](#serviços), todos opcionais.

```bash
curl -X PATCH http://localhost:3000/services/b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"price": 280.5, "durationMinutes": 150}'
```

**Resposta `200 OK`:**

```json
{
  "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04",
  "name": "Coloração completa",
  "category": {
    "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63",
    "name": "Cabelo"
  },
  "specialty": {
    "id": "9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f",
    "name": "Colorista"
  },
  "durationMinutes": 150,
  "price": 280.5,
  "active": true
}
```

**Erros:**

| Status | Quando                                                                                         |
| ------ | ---------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos, ou nenhum campo enviado (`"Informe ao menos um campo para atualizar"`) |
| `400`  | Categoria ou especialidade inexistente                                                         |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                       |
| `404`  | Serviço não encontrado                                                                         |
| `409`  | Já existe outro serviço com esse nome                                                          |

---

#### `DELETE /services/:id`

Exclui o serviço permanentemente. **Não pode ser desfeito.** Serviços em uso não podem ser excluídos; nesse caso, inative o serviço com [`PATCH /services/:id`](#patch-servicesid) (`"active": false`). Apenas `ADMIN`.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do serviço |

```bash
curl -X DELETE http://localhost:3000/services/b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------- |
| `400`  | ID inválido                                                                                             |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                |
| `404`  | Serviço não encontrado                                                                                  |
| `409`  | O serviço tem agendamentos (`"Não é possível excluir este serviço porque existem registros vinculados: 4 agendamentos. Inative-o (active: false)."`) |

> Categorias e especialidades que têm serviços vinculados também não podem ser excluídas: [`DELETE /categories/:id`](#delete-categoriesid) e [`DELETE /specialties/:id`](#delete-specialtiesid) respondem `409`.

---

### Agendamentos

Agendamento de um [serviço](#serviços) para um [cliente](#clientes) com um profissional. Todas as rotas de `/appointments` exigem autenticação:

- `ADMIN` e `RECEPTIONIST` criam, editam, mudam o status e veem todos os agendamentos, e consultam os [horários disponíveis](#get-appointmentsavailable-slots).
- `PROFESSIONAL` vê **só os próprios** agendamentos e muda o status deles para `COMPLETED` ou `NO_SHOW`. Não confirma, não inicia e não cancela. Agendamentos de outros profissionais respondem `404`. Não consulta os horários disponíveis (`403`).

Agendamentos **não são excluídos**: guardam o histórico do salão. Para desistir de um, mude o status para `CANCELED`. Pelo mesmo motivo, cliente, serviço ou profissional com agendamentos não podem ser excluídos (`409`).

Criar, remarcar, transferir, confirmar e cancelar um agendamento, e marcar que o cliente não compareceu, geram [notificações](#notificações) para o profissional. Quando é o profissional quem conclui o atendimento ou marca que o cliente não compareceu, administradores e recepcionistas são notificados.

Os atendimentos concluídos formam o [histórico do cliente](#get-customersidhistory).

Os exemplos usam a cliente **Mariana Costa** (id `2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74`), o serviço **Coloração completa** (id `b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04`, 120 minutos, R$ 250) e o profissional **Kenji Kishimoto** (perfil profissional `d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a`, especialidade Colorista, atende de segunda a sábado no turno Integral, das 08:00 às 18:00). O agendamento de exemplo tem id `1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f`.

**Regras do agendamento** (conferidas ao criar e ao remarcar):

| Regra                                                                                                        | Erro                                                                  |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Cliente, serviço e profissional existem                                                                      | `400` (`"O cliente informado não existe"` etc.)                       |
| `professionalId` é o id do perfil profissional, não o do usuário                                             | `400` `"O ID informado é de um usuário, e não de um profissional"` |
| O serviço está ativo (ao escolher o serviço)                                                                 | `400` `"O serviço informado está inativo"`                            |
| O usuário do profissional ainda tem o perfil `PROFESSIONAL` (veja [Troca de perfil](#troca-de-perfil))       | `400` `"O usuário informado não tem mais o perfil Profissional"`      |
| O usuário do profissional está ativo                                                                         | `400` `"O profissional informado está inativo"`                       |
| O profissional tem a especialidade que o serviço exige                                                       | `400` `"O profissional não tem a especialidade exigida pelo serviço"` |
| O profissional atende no dia da semana da data (o dia está na [jornada](#usuários) dele)                    | `400` `"O profissional não atende neste dia da semana"`               |
| O atendimento inteiro, do início ao fim, cabe em **uma** faixa de horário do profissional naquele dia         | `400` `"O horário fica fora da jornada do profissional neste dia (08:00 às 18:00). O atendimento precisa caber inteiro em uma faixa"` (com várias faixas: `"... fora das faixas de horário do profissional neste dia (08:00 às 12:00, 13:00 às 18:00) ..."`) |
| A data e o horário não passaram (no fuso do salão, [`APP_TIME_ZONE`](configuracao.md#variáveis-de-ambiente)) | `400` `"Não é possível agendar em uma data ou horário que já passou"` |
| O profissional está livre durante toda a duração do serviço                                                  | `409` `"O profissional já tem um agendamento nesse horário"`          |

> **Horário da jornada:** valem as [faixas de horário](#jornada-de-trabalho) que o profissional cadastrou para o dia ou, sem elas, as faixas do [turno padrão](#turno-padrão). O atendimento precisa caber inteiro em **uma** faixa: pode começar exatamente quando a faixa começa e terminar exatamente quando ela termina (ex.: na faixa das 08:00 às 18:00, um serviço de 120 minutos pode começar até as 16:00), mas não pode atravessar o intervalo entre duas faixas (com 08:00–12:00 e 13:00–18:00, um serviço de 120 minutos às 11:00 é recusado). A mensagem de erro traz as faixas daquele dia. Para oferecer só horários válidos, use os itens com `available: true` de [`GET /appointments/available-slots`](#get-appointmentsavailable-slots). Do outro lado, a jornada não pode mudar de um jeito que deixe agendamentos futuros de fora: editar as faixas do [turno padrão](#put-default-shift), retirar um dia do profissional ([`PATCH /users/:id`](#patch-usersid)) ou mudar as faixas do dia ([`PUT /professionals/me/work-schedule/:dayOfWeek`](#put-professionalsmework-scheduledayofweek)) é recusado com `409` enquanto houver agendamentos `SCHEDULED` ou `CONFIRMED` afetados.

> O conflito de horários é garantido também pelo banco de dados: mesmo com duas recepcionistas agendando ao mesmo tempo, só um agendamento fica. Agendamentos `CANCELED` e `NO_SHOW` não ocupam a agenda, e um atendimento pode começar exatamente quando o anterior termina.

**Duração e valor** são copiados do serviço no momento do agendamento e não podem ser alterados. Se o preço do serviço mudar depois, os agendamentos já feitos mantêm o valor antigo.

**Status:**

| Status        | Significado               | Pode mudar para                                   |
| ------------- | ------------------------- | ------------------------------------------------- |
| `SCHEDULED`   | Agendado (status inicial) | `CONFIRMED`, `CANCELED`                           |
| `CONFIRMED`   | Confirmado pelo cliente   | `IN_PROGRESS`, `CANCELED`, `NO_SHOW`              |
| `IN_PROGRESS` | Em atendimento            | `COMPLETED`, `NO_SHOW`                            |
| `COMPLETED`   | Concluído                 | — (final)                                         |
| `CANCELED`    | Cancelado                 | — (final)                                         |
| `NO_SHOW`     | Cliente não compareceu    | — (final)                                         |

Em andamento e Não compareceu exigem que o agendamento tenha sido confirmado: um agendamento ainda `SCHEDULED` precisa ser confirmado antes.

**Estados finais:** `COMPLETED`, `CANCELED` e `NO_SHOW` não aceitam nenhuma mudança, nem para correção. Antes de chegar a um deles, cada perfil pode mudar o status dentro do que lhe é permitido.

**Início automático:** a cada minuto, todo agendamento `CONFIRMED` cujo horário de início já chegou (no fuso do salão, [`APP_TIME_ZONE`](configuracao.md#variáveis-de-ambiente)) passa para `IN_PROGRESS`, sem ação de ninguém. A mudança entra na [auditoria](#auditoria) como `Alterar status`, sem usuário e com "(automático)" na descrição; se a auditoria falhar, nenhum agendamento muda e a próxima execução tenta de novo. Agendamentos ainda `SCHEDULED` no horário de início continuam `SCHEDULED`.

**Início manual:** qualquer perfil (o profissional, só nos próprios agendamentos) também pode passar um agendamento `CONFIRMED` para `IN_PROGRESS` em [`PATCH /appointments/:id/status`](#patch-appointmentsidstatus), **só no dia do agendamento** (no fuso do salão), antes ou depois do horário de início. Serve para começar mais cedo ou para quando o início automático falhar. Em outro dia, a resposta é `400`. Se o sistema iniciar o agendamento ao mesmo tempo, quem chegar depois recebe `409`.

> **Não compareceu só depois do horário de início:** `NO_SHOW` vale a partir de `IN_PROGRESS` ou de `CONFIRMED`, mas **só quando o horário de início já chegou** (no fuso do salão). Como o início costuma ser automático, na prática o agendamento já está `IN_PROGRESS` quando o salão percebe que o cliente não veio. Antes do horário, se o cliente avisa que não vem, o caminho é **cancelar** (`CANCELED`, só `ADMIN` e `RECEPTIONIST`); marcar `NO_SHOW` antes do horário responde `400`. Marcar `NO_SHOW` libera o horário do profissional na agenda.

**Resposta:** todas as rotas devolvem o agendamento neste formato:

| Campo             | Tipo           | Descrição                                       |
| ----------------- | -------------- | ----------------------------------------------- |
| `id`              | UUID           | ID do agendamento                               |
| `customer`        | objeto         | `id`, `name` e `phone` do cliente               |
| `service`         | objeto         | `id` e `name` do serviço                        |
| `professional`    | objeto         | `id` do perfil profissional e `name` do usuário |
| `date`            | string         | `AAAA-MM-DD`                                    |
| `startTime`       | string         | Início, `HH:MM`                                 |
| `endTime`         | string         | Término, `HH:MM` (início + duração)             |
| `durationMinutes` | inteiro        | Duração em minutos, copiada do serviço          |
| `price`           | número         | Valor em reais, copiado do serviço              |
| `status`          | string         | Um dos status da tabela acima                   |
| `notes`           | string ou null | Observações                                     |

#### `POST /appointments`

Cria um agendamento com status `SCHEDULED`. Apenas `ADMIN` e `RECEPTIONIST`.

**Body:**

| Campo            | Tipo           | Obrigatório | Descrição                                                                                       |
| ---------------- | -------------- | ----------- | ----------------------------------------------------------------------------------------------- |
| `customerId`     | UUID           | Sim         | ID do cliente                                                                                   |
| `serviceId`      | UUID           | Sim         | ID de um serviço ativo                                                                          |
| `professionalId` | UUID           | Sim         | ID do **perfil profissional** (`id` em [`GET /professionals`](#get-professionals)), não do usuário |
| `date`           | string         | Sim         | `AAAA-MM-DD`                                                                                    |
| `startTime`      | string         | Sim         | `HH:MM`, 24 horas                                                                               |
| `notes`          | string ou null | Não         | Até 1000 caracteres                                                                             |

Duração, valor e status não são aceitos no body.

> **Atenção ao `professionalId`:** ele é o `id` do **perfil profissional**, que vem em `professional.id` no usuário (ex.: em [`GET /users`](#get-users)), e não o `id` do usuário. Para o Kenji Kishimoto, use `d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a` (o `professional.id`), não o `id` do usuário dele. Enviar o id do usuário responde `400` com `"O ID informado é de um usuário, e não de um profissional"`. O mesmo vale para o filtro `professionalId` de [`GET /appointments`](#get-appointments) e para a transferência em [`PATCH /appointments/{id}`](#patch-appointmentsid).

```bash
curl -X POST http://localhost:3000/appointments \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"customerId": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74", "serviceId": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04", "professionalId": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a", "date": "2026-11-20", "startTime": "14:00", "notes": "Cliente prefere a franja mais curta."}'
```

**Resposta `201 Created`:**

```json
{
  "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
  "customer": {
    "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
    "name": "Mariana Costa",
    "phone": "11987654321"
  },
  "service": { "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04", "name": "Coloração completa" },
  "professional": { "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a", "name": "Kenji Kishimoto" },
  "date": "2026-11-20",
  "startTime": "14:00",
  "endTime": "16:00",
  "durationMinutes": 120,
  "price": 250,
  "status": "SCHEDULED",
  "notes": "Cliente prefere a franja mais curta."
}
```

**Erros:**

| Status | Quando                                                                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Campos inválidos (ex.: `"Data inválida. Use o formato AAAA-MM-DD"`, `"Horário inválido. Use o formato HH:MM (24 horas)"`) ou uma das [regras do agendamento](#agendamentos) |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                                                                                      |
| `409`  | O profissional já tem um agendamento nesse horário                                                                                                                          |

---

#### `GET /appointments`

Lista os agendamentos por data e horário, com paginação e filtros. Para profissionais, só os próprios (o filtro `professionalId` é ignorado).

**Parâmetros de query:**

| Parâmetro        | Tipo    | Padrão | Descrição                      |
| ---------------- | ------- | ------ | ------------------------------ |
| `date`           | string  | —      | Só deste dia (`AAAA-MM-DD`)    |
| `dateFrom`       | string  | —      | A partir deste dia (inclusive) |
| `dateTo`         | string  | —      | Até este dia (inclusive)       |
| `professionalId` | UUID    | —      | Só deste perfil profissional   |
| `customerId`     | UUID    | —      | Só deste cliente               |
| `serviceId`      | UUID    | —      | Só deste serviço               |
| `status`         | string  | —      | Só com este status             |
| `page`           | inteiro | `1`    | Página, a partir de 1          |
| `limit`          | inteiro | `20`   | Itens por página, de 1 a 100   |

```bash
curl "http://localhost:3000/appointments?date=2026-11-20&professionalId=d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** os agendamentos em `data`, no formato da resposta de [`POST /appointments`](#post-appointments), e a paginação em `meta`:

```json
{
  "data": [
    {
      "id": "1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f",
      "customer": {
        "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
        "name": "Mariana Costa",
        "phone": "11987654321"
      },
      "service": { "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04", "name": "Coloração completa" },
      "professional": { "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a", "name": "Kenji Kishimoto" },
      "date": "2026-11-20",
      "startTime": "14:00",
      "endTime": "16:00",
      "durationMinutes": 120,
      "price": 250,
      "status": "SCHEDULED",
      "notes": "Cliente prefere a franja mais curta."
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| Status | Quando                                              |
| ------ | --------------------------------------------------- |
| `400`  | Filtros inválidos, ou `dateFrom` depois de `dateTo` |

---

#### `GET /appointments/available-slots`

Lista os horários para agendar um serviço com um profissional em um dia, indicando quais estão livres e quais estão indisponíveis. Apenas `ADMIN` e `RECEPTIONIST`, que são quem agenda: com o perfil `PROFESSIONAL`, a resposta é `403`, mesmo consultando o próprio perfil profissional.

**Como os horários são calculados:**

- Os candidatos vão **de 30 em 30 minutos a partir do início de cada faixa** de horário do profissional no dia (as [faixas próprias](#jornada-de-trabalho) ou, sem elas, o turno padrão). Com as faixas 08:00–12:00 e 13:00–18:00: 08:00, 08:30, 09:00... e 13:00, 13:30... Uma faixa que começa às 09:15 dá 09:15, 09:45...
- Um horário só entra na lista quando o serviço inteiro **cabe na mesma faixa** (um serviço de 60 minutos na faixa 08:00–12:00 vai até as 11:00).
- Todos esses horários são retornados, inclusive os ocupados, para que a tela os mostre como indisponíveis em vez de escondê-los (RF19-NF04). Cada um traz `available`:
  - `false` quando **conflita** com outro agendamento ativo do profissional (agendamentos `CANCELED` e `NO_SHOW` não ocupam a agenda) ou **já passou** (no fuso do salão; para uma data passada, todos vêm com `false`);
  - `true` nos demais.
- Num dia em que o profissional **não atende**, a resposta é `200` com `workDay: false` e listas vazias.

Os horários seguem as mesmas [regras do agendamento](#agendamentos): um horário com `available: true` pode ser enviado direto em [`POST /appointments`](#post-appointments) (a não ser que outra pessoa agende antes, o que responde `409`).

**Parâmetros de query:**

| Parâmetro             | Tipo   | Obrigatório                    | Descrição                                                                                                  |
| --------------------- | ------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `professionalId`      | UUID   | Sim                            | ID do **perfil profissional** (`id` em [`GET /professionals`](#get-professionals))                        |
| `serviceId`           | UUID   | Sim                            | Serviço ativo: a duração dele decide quais horários cabem                                                 |
| `date`                | string | Sim                            | Dia, `AAAA-MM-DD`                                                                                          |
| `ignoreAppointmentId` | UUID   | Não                            | Ao remarcar, o ID do agendamento que está sendo editado: o horário que ele ocupa conta como livre         |

```bash
curl "http://localhost:3000/appointments/available-slots?professionalId=d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a&serviceId=b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04&date=2026-11-20" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** o Kenji atende com as faixas 08:00–12:00 e 13:00–18:00 e já tem a coloração da Mariana às 14:00 (até 16:00). O serviço tem 120 minutos:

```json
{
  "date": "2026-11-20",
  "professionalId": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a",
  "serviceId": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04",
  "durationMinutes": 120,
  "workDay": true,
  "timeRanges": [
    { "startTime": "08:00", "endTime": "12:00" },
    { "startTime": "13:00", "endTime": "18:00" }
  ],
  "slots": [
    { "startTime": "08:00", "endTime": "10:00", "available": true },
    { "startTime": "08:30", "endTime": "10:30", "available": true },
    { "startTime": "09:00", "endTime": "11:00", "available": true },
    { "startTime": "09:30", "endTime": "11:30", "available": true },
    { "startTime": "10:00", "endTime": "12:00", "available": true },
    { "startTime": "13:00", "endTime": "15:00", "available": false },
    { "startTime": "13:30", "endTime": "15:30", "available": false },
    { "startTime": "14:00", "endTime": "16:00", "available": false },
    { "startTime": "14:30", "endTime": "16:30", "available": false },
    { "startTime": "15:00", "endTime": "17:00", "available": false },
    { "startTime": "15:30", "endTime": "17:30", "available": false },
    { "startTime": "16:00", "endTime": "18:00", "available": true }
  ]
}
```

| Campo             | Tipo    | Descrição                                                                                   |
| ----------------- | ------- | ------------------------------------------------------------------------------------------- |
| `durationMinutes` | inteiro | Duração do serviço, em minutos                                                              |
| `workDay`         | boolean | `false` quando o profissional não atende neste dia da semana (as listas vêm vazias)        |
| `timeRanges`      | lista   | Faixas de horário do profissional no dia, em ordem                                          |
| `slots`           | lista   | Horários em ordem: `startTime` e `endTime` (início + duração do serviço), `HH:MM`, e `available` (`false` quando ocupado ou já passou) |

**Erros:**

| Status | Quando                                                                                                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Parâmetros inválidos, `professionalId` não enviado (`"Informe o profissional"`), serviço ou profissional inexistente ou inativo, ou profissional sem a especialidade do serviço |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                                                                                                                 |

**Resposta `403 Forbidden`** (token de um usuário `PROFESSIONAL`):

```json
{
  "message": "Você não tem permissão para acessar este recurso",
  "error": "Forbidden",
  "statusCode": 403
}
```

---

#### `GET /appointments/:id`

Retorna um agendamento. Profissionais só veem os próprios.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição         |
| --------- | ---- | ----------------- |
| `id`      | UUID | ID do agendamento |

```bash
curl http://localhost:3000/appointments/1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** mesmo formato da resposta de [`POST /appointments`](#post-appointments).

**Erros:**

| Status | Quando                                                                    |
| ------ | ------------------------------------------------------------------------- |
| `400`  | ID inválido                                                               |
| `404`  | Agendamento não encontrado (ou de outro profissional, para profissionais) |

---

#### `PATCH /appointments/:id`

Edita um agendamento com status `SCHEDULED` ou `CONFIRMED`. Envie só os campos que vão mudar; pelo menos um é obrigatório. Apenas `ADMIN` e `RECEPTIONIST`.

- Ao mudar serviço, profissional, data ou horário, as [regras do agendamento](#agendamentos) são conferidas de novo.
- Ao mudar o serviço, a duração e o valor passam a ser os do novo serviço.
- `notes` aceita `null` para apagar.
- O **cliente não pode ser trocado** (RF21): um agendamento feito para o cliente errado deve ser cancelado e criado de novo para o cliente certo, o que mantém o histórico de cada cliente correto. Enviar `customerId`, mesmo com o cliente atual, responde `400`.
- O status muda pela rota [`PATCH /appointments/:id/status`](#patch-appointmentsidstatus).

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição         |
| --------- | ---- | ----------------- |
| `id`      | UUID | ID do agendamento |

**Body:** qualquer um dos campos de [`POST /appointments`](#post-appointments), todos opcionais, **menos `customerId`**: `serviceId`, `professionalId`, `date`, `startTime` e `notes`.

```bash
curl -X PATCH http://localhost:3000/appointments/1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"startTime": "16:00", "notes": null}'
```

**Resposta `200 OK`:** o agendamento atualizado, no formato da resposta de [`POST /appointments`](#post-appointments) (neste exemplo, `"startTime": "16:00"`, `"endTime": "18:00"` e `"notes": null`).

**Erros:**

| Status | Quando                                                                                                                                                |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos, nenhum campo enviado, agendamento que não está `SCHEDULED` nem `CONFIRMED`, ou uma das [regras do agendamento](#agendamentos) |
| `400`  | `customerId` enviado (`"O cliente de um agendamento não pode ser alterado. Cancele este agendamento e crie um novo para o cliente certo"`) |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)                                                                                                                |
| `404`  | Agendamento não encontrado                                                                                                                            |
| `409`  | O profissional já tem um agendamento nesse horário, ou o status mudou enquanto o agendamento era editado                                              |

---

#### `PATCH /appointments/:id/status`

Muda o status seguindo o [fluxo](#agendamentos). Qualquer usuário logado, com estas restrições para `PROFESSIONAL`: só nos próprios agendamentos e só para `IN_PROGRESS`, `COMPLETED` ou `NO_SHOW`. `IN_PROGRESS` manual só vale no dia do agendamento (veja [início manual](#agendamentos)).

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição         |
| --------- | ---- | ----------------- |
| `id`      | UUID | ID do agendamento |

**Body:**

| Campo    | Tipo   | Obrigatório | Descrição                             |
| -------- | ------ | ----------- | ------------------------------------- |
| `status` | string | Sim         | Novo status (veja a tabela de status) |

```bash
curl -X PATCH http://localhost:3000/appointments/1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f/status \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"status": "CONFIRMED"}'
```

**Resposta `200 OK`:** o agendamento com o novo status, no formato da resposta de [`POST /appointments`](#post-appointments).

**Erros:**

| Status | Quando                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `400`  | ID ou status inválido, ou mudança fora do fluxo (ex.: `"Não é possível mudar o status de Agendado para Não compareceu"`)                               |
| `400`  | `IN_PROGRESS` fora do dia do agendamento (`"O atendimento só pode ser iniciado manualmente no dia do agendamento"`)                                     |
| `400`  | `NO_SHOW` antes do horário de início (`"Não compareceu só pode ser marcado a partir do horário de início do agendamento. Antes disso, cancele o agendamento"`) |
| `403`  | Profissional usando um status que não pode (`"Profissionais só podem marcar os próprios agendamentos como Em andamento, Concluído ou Não compareceu"`) |
| `404`  | Agendamento não encontrado (ou de outro profissional, para profissionais)                                                                              |
| `409`  | O status mudou enquanto era alterado (outra pessoa ou o início automático mudou ao mesmo tempo): busque o agendamento e tente de novo                 |

---

### Notificações

Avisos para o usuário logado, criados **pela própria API** quando algo acontece. Não há rota para criar notificações. Todas as rotas de `/notifications` exigem autenticação e valem para qualquer perfil, mas cada usuário só vê e marca **as próprias**: notificações de outra pessoa respondem `404`. Notificações **não são excluídas**: marcar como lida não remove a notificação, que continua na listagem completa.

Cada usuário recebe só as notificações ligadas ao seu perfil e às suas atividades: o profissional, as dos próprios agendamentos; administradores e recepcionistas, as ações dos profissionais; administradores, também as falhas de envio do e-mail de primeiro acesso.

Os exemplos usam o profissional **Kenji Kishimoto** e a notificação de id `6e2c8a4f-1b3d-4f5a-9c7e-2d4f6a8b0c1e`, sobre o [agendamento de exemplo](#agendamentos).

**Para o profissional do agendamento:**

| Evento                                                   | Tipo      | Título                  |
| -------------------------------------------------------- | --------- | ----------------------- |
| Novo agendamento                                         | `INFO`    | Novo agendamento        |
| Agendamento remarcado (data, horário ou serviço)         | `WARNING` | Agendamento remarcado   |
| Agendamento passado para outro profissional (o anterior) | `WARNING` | Agendamento transferido |
| Agendamento passado para outro profissional (o novo)     | `INFO`    | Novo agendamento        |
| Cliente do agendamento trocado                           | `WARNING` | Agendamento alterado    |
| Agendamento confirmado                                   | `SUCCESS` | Agendamento confirmado  |
| Agendamento cancelado                                    | `ERROR`   | Agendamento cancelado   |
| Cliente não compareceu                                   | `WARNING` | Cliente não compareceu  |

**Para administradores e recepcionistas** (todos os ativos), quando a mudança é feita por um **profissional**:

| Evento                                              | Tipo      | Título                 |
| --------------------------------------------------- | --------- | ---------------------- |
| O profissional concluiu o atendimento               | `SUCCESS` | Atendimento concluído  |
| O profissional marcou que o cliente não compareceu  | `WARNING` | Cliente não compareceu |

A mensagem inclui o profissional, ex.: `"Coloração completa de Mariana Costa, 20/11/2026 às 14:00, com Kenji Kishimoto."`. Essas mesmas mudanças feitas por administradores ou recepcionistas não notificam a equipe.

**Para administradores** (todos os ativos, inclusive quem fez o cadastro):

| Evento                                                           | Tipo    | Título                                 |
| ---------------------------------------------------------------- | ------- | -------------------------------------- |
| O e-mail com o link de primeiro acesso de um usuário novo falhou | `ERROR` | E-mail de primeiro acesso não enviado  |

A mensagem diz para quem o link não foi enviado, ex.: `"Não foi possível enviar o link de primeiro acesso para Ana Souza (ana.souza@exemplo.com). Reenvie o link na tela de Usuários."`. O reenvio é feito em [`POST /users/:id/first-access-link`](#post-usersidfirst-access-link).

- Quem fez a mudança não é notificado sobre a própria ação (ex.: o profissional que marca "não compareceu").
- Mudar só as observações ou o início automático do atendimento não geram notificação. Concluir o atendimento só notifica a equipe, e só quando é o profissional quem conclui.
- A mensagem traz o cliente, o serviço, a data e o horário, ex.: `"Coloração completa de Mariana Costa, 20/11/2026 às 14:00."`. Na remarcação, inclui também o que era antes.
- Se a criação de uma notificação falhar, o agendamento não é afetado: a falha só fica registrada no log.
- As notificações de um usuário são apagadas junto com ele.

**Tipos:** `INFO` (informação), `SUCCESS` (sucesso), `WARNING` (atenção) e `ERROR` (problema). Servem para o front-end escolher a cor e o ícone.

**Resposta:** as rotas devolvem a notificação neste formato:

| Campo       | Tipo    | Descrição                                 |
| ----------- | ------- | ----------------------------------------- |
| `id`        | UUID    | ID da notificação                         |
| `type`      | string  | `INFO`, `SUCCESS`, `WARNING` ou `ERROR`   |
| `title`     | string  | Título, até 120 caracteres                |
| `message`   | string  | Mensagem, até 255 caracteres              |
| `read`      | boolean | `true` depois de marcada como lida        |
| `createdAt` | string  | Data e hora da criação (ISO 8601, em UTC) |

#### `GET /notifications`

Lista as notificações do usuário logado, das mais novas para as mais antigas, com paginação e filtros.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                                                          |
| --------- | ------- | ------ | ------------------------------------------------------------------ |
| `read`    | boolean | —      | `false`: só as não lidas. `true`: só as lidas. Sem o filtro: todas |
| `type`    | string  | —      | Só deste tipo                                                      |
| `page`    | inteiro | `1`    | Página, a partir de 1                                              |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100                                       |

```bash
curl "http://localhost:3000/notifications?read=false" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "6e2c8a4f-1b3d-4f5a-9c7e-2d4f6a8b0c1e",
      "type": "INFO",
      "title": "Novo agendamento",
      "message": "Coloração completa de Mariana Costa, 20/11/2026 às 14:00.",
      "read": false,
      "createdAt": "2026-11-14T15:42:10.123Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
}
```

**Erros:**

| Status | Quando                                                                               |
| ------ | ------------------------------------------------------------------------------------ |
| `400`  | Filtros inválidos (ex.: `"Filtro de lidas inválido"`, `"Tipo inválido"`) |

---

#### `GET /notifications/unread-count`

Quantas notificações o usuário logado ainda não leu. Feita para o contador do sino no front-end.

```bash
curl http://localhost:3000/notifications/unread-count \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{ "count": 3 }
```

---

#### `PATCH /notifications/:id/read`

Marca uma notificação como lida. Marcar de novo uma notificação já lida não dá erro.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição         |
| --------- | ---- | ----------------- |
| `id`      | UUID | ID da notificação |

```bash
curl -X PATCH http://localhost:3000/notifications/6e2c8a4f-1b3d-4f5a-9c7e-2d4f6a8b0c1e/read \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** a notificação, no formato acima, com `"read": true`.

**Erros:**

| Status | Quando                                           |
| ------ | ------------------------------------------------ |
| `400`  | ID inválido                                      |
| `404`  | Notificação não encontrada (ou de outro usuário) |

---

#### `PATCH /notifications/read-all`

Marca como lidas todas as notificações não lidas do usuário logado.

```bash
curl -X PATCH http://localhost:3000/notifications/read-all \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** quantas foram marcadas.

```json
{ "updated": 3 }
```

---

### Auditoria

Registro de quem fez o quê e quando, gravado **pela própria API**. Só `ADMIN` consulta (os demais recebem `403`). Os registros **não podem ser criados, editados nem excluídos pela API**.

**O que é registrado:**

| Módulo         | Ações                                                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Autenticação   | `Login`, `Login falhou`, `Login recusado` (usuário inativo), `Login bloqueado` (bloqueio por e-mail), `Logout`, `Alterar senha`, `Alterar senha falhou`, `Primeiro acesso`, `Redefinir senha`, `Recuperar senha` |
| Usuários       | `Criar`, `Editar`, `Excluir`, `Reenviar primeiro acesso`, `Falha no envio de e-mail` (o link de primeiro acesso não foi enviado) |
| Clientes       | `Criar`, `Editar`, `Excluir`                                                                                                   |
| Categorias     | `Criar`, `Editar`, `Excluir`                                                                                                   |
| Especialidades | `Criar`, `Editar`, `Excluir`                                                                                                   |
| Serviços       | `Criar`, `Editar`, `Excluir`                                                                                                   |
| Agendamentos   | `Criar`, `Editar`, `Alterar status` (inclusive o início automático, sem usuário)                                               |
| Jornada de trabalho | `Editar faixas` (o profissional que mudou é o usuário do registro)                                                         |
| Faturamento    | `Gerar relatório` (período, atendimentos concluídos e total; a consulta em JSON não é registrada)                              |

- Só alterações que **deram certo** são registradas: um pedido recusado (ex.: `409`) não muda nada e não entra na auditoria. Os acessos são registrados mesmo quando falham (ex.: senha incorreta).
- O registro afetado vem em `target`, com o `id` e o `name` (nome no momento da ação). O módulo diz o que é o `id` (cliente em `Clientes`, usuário em `Usuários`, agendamento em `Agendamentos`...), então o front pode usá-lo num link, por exemplo para o perfil do cliente. O registro pode já ter sido excluído depois, então o link precisa tratar o `404`. `target` é `null` nas ações que não são sobre um registro (acessos do módulo `Autenticação` e relatório do faturamento).
- A descrição é escrita em frases, prontas para exibir: diz o que foi feito e cita o registro pelo nome, **entre aspas** (**nunca pelo id**, que fica em `target`). Nas edições traz **só os nomes** dos campos alterados, nunca os valores. Senhas, tokens e o conteúdo das requisições nunca são gravados. Exemplos:
  - Criar: `Cadastrou "Mariana Costa".`
  - Editar: `Alterou telefone e observações de "Mariana Costa".` (vários campos: `Alterou nome, e-mail e data de nascimento de "Kenji Kishimoto".`; sem campos reconhecidos: `Editou "Mariana Costa".`)
  - Troca de perfil: `Alterou perfil de "Ana Souza". Perfil mudou de Recepcionista para Profissional.`
  - Alterar status: `Alterou o status de "Mariana Costa, Coloração completa, 20/11/2026 às 14:00" para Cancelado. Status anterior: Confirmado.` (o `name` do agendamento é `Mariana Costa, Coloração completa, 20/11/2026 às 14:00`). No início automático: `Status de "..." alterado automaticamente para Em andamento. Status anterior: Confirmado.`
  - Jornada: `Alterou faixas de horário de "Segunda-feira: 08:00 às 12:00, 13:00 às 18:00".` (ou `Segunda-feira: turno padrão (08:00 às 18:00)` quando o dia volta ao turno). O dia e o turno padrão não têm id: `target.id` vem `null`.
  - Reenviar primeiro acesso: `Reenviou o link de primeiro acesso.` (o usuário vem em `target.id`).
  - Falha no envio de e-mail: `Não foi possível enviar o link de primeiro acesso para "Ana Souza".` (o usuário que não recebeu o link vem em `target`; quem registra a ação é o administrador que o cadastrou).
  - Excluir: as exclusões não sabem o nome, então `target` traz só o `id` (`name` `null`) e a descrição é `Excluiu um registro.`.
- Os registros gravados antes de `target` existir foram convertidos: o id que estava no texto passou para `target.id` e saiu da descrição. Depois, as descrições antigas, com as partes separadas por `; ` (ex.: `Mariana Costa; campos: Telefone, Observações`), foram reescritas nas mesmas frases dos registros novos, e os agendamentos passaram a ter a data no formato `20/11/2026 às 14:00` também em `target.name`. Nos registros do turno padrão e da jornada, que não tinham `target`, o nome do dia ou do turno foi para `target.name`. As falhas no envio do link de primeiro acesso também ganharam a frase nova, com o usuário em `target`. As entradas de `Autenticação` e `Faturamento` não mudaram.
- Num login com e-mail não cadastrado, não há usuário: `user.id` e `user.role` vêm `null` e `user.email` traz o e-mail digitado.
- Cada registro guarda o nome, o e-mail e o perfil (`ADMIN`, `RECEPTIONIST` ou `PROFESSIONAL`) do usuário **no momento da ação**: mudar o perfil do usuário depois não altera os registros antigos. Excluir o usuário depois não apaga a auditoria: os registros continuam, com `user.id` `null`.
- Registros gravados antes de o perfil passar a ser guardado receberam o perfil que o usuário tinha na atualização da API; os de usuários já excluídos ficaram com `user.role` `null`.
- Marcar notificações como lidas não é auditado (é a caixa de entrada pessoal de cada usuário).
- Cada alteração e o seu registro são gravados **juntos, na mesma transação**: se o registro não puder ser gravado, a alteração é desfeita e a requisição responde `500` (nada fica salvo pela metade, então tentar de novo é seguro). O mesmo vale para o início automático, para o relatório do faturamento, que só é entregue se o registro for gravado, e para as **senhas** (módulo `Autenticação`): no primeiro acesso, na redefinição pelo link e na troca da própria senha, a senha nova, o token usado (ou os links pendentes revogados) e o registro são gravados juntos. Se o registro falhar, a senha continua a antiga e o link continua valendo.
- Os demais registros de **acesso** (módulo `Autenticação`: login, login recusado ou bloqueado, logout, pedido de recuperação e tentativa de troca de senha com a senha atual errada) são a exceção: uma falha ao gravá-los nunca impede a operação e fica só no log da API.

Os exemplos usam a administradora `admin@exemplo.com` (id `3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f`).

#### `GET /audit-logs`

Lista os registros, dos mais novos para os mais antigos, com paginação e filtros. Apenas `ADMIN`.

**Parâmetros de query:**

| Parâmetro  | Tipo    | Padrão | Descrição                                                      |
| ---------- | ------- | ------ | -------------------------------------------------------------- |
| `userId`   | UUID    | —      | Só as ações deste usuário                                      |
| `role`     | string  | —      | Só as ações de quem tinha este perfil no momento da ação: `ADMIN`, `RECEPTIONIST` ou `PROFESSIONAL` |
| `module`   | string  | —      | Só deste módulo (nome exato, ex.: `Clientes`)                  |
| `action`   | string  | —      | Só desta ação (nome exato, ex.: `Login falhou`)                |
| `targetId` | UUID    | —      | Só as ações sobre este registro (ex.: o histórico de um cliente, inclusive a exclusão) |
| `dateFrom` | string  | —      | A partir deste dia (`AAAA-MM-DD`, inclusive), no fuso do salão |
| `dateTo`   | string  | —      | Até este dia (`AAAA-MM-DD`, inclusive), no fuso do salão       |
| `page`     | inteiro | `1`    | Página, a partir de 1                                          |
| `limit`    | inteiro | `20`   | Itens por página, de 1 a 100                                   |

Os dias são interpretados no fuso do salão ([`APP_TIME_ZONE`](configuracao.md#variáveis-de-ambiente)).

```bash
curl "http://localhost:3000/audit-logs?module=Clientes&targetId=2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
{
  "data": [
    {
      "id": "0a8c6e4b-2d1f-4e3a-9b5c-7d9f1a3c5e7b",
      "user": {
        "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
        "name": "Administrador",
        "email": "admin@exemplo.com",
        "role": "ADMIN"
      },
      "module": "Clientes",
      "action": "Excluir",
      "target": {
        "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
        "name": null
      },
      "description": "Excluiu um registro.",
      "createdAt": "2026-11-16T10:05:41.310Z"
    },
    {
      "id": "6e2a4c8d-1f3b-4a5e-9c7d-0b2d4f6a8c1e",
      "user": {
        "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
        "name": "Administrador",
        "email": "admin@exemplo.com",
        "role": "ADMIN"
      },
      "module": "Clientes",
      "action": "Editar",
      "target": {
        "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
        "name": "Mariana Costa"
      },
      "description": "Alterou telefone e observações de \"Mariana Costa\".",
      "createdAt": "2026-11-14T15:42:10.123Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 2, "totalPages": 1 }
}
```

| Campo         | Descrição                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| `user`        | `id`, `name`, `email` e `role` (perfil) de quem fez a ação, no momento da ação. `id` é `null` se o usuário foi excluído ou não existia; `role` é `null` quando não havia usuário |
| `module`      | Módulo afetado                                                                                                        |
| `action`      | O que foi feito                                                                                                       |
| `target`      | Registro afetado: `id` (o módulo diz de quê; pode já ter sido excluído; `null` quando o registro não tem id, como o turno padrão) e `name` no momento da ação (`null` nas exclusões). `target` é `null` quando a ação não é sobre um registro (ex.: login) |
| `description` | Texto legível: nome do registro (sem o id) e campos alterados (sem valores)                                           |
| `createdAt`   | Data e hora (ISO 8601, em UTC)                                                                                        |

**Erros:**

| Status | Quando                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------ |
| `400`  | Filtros inválidos (ex.: `"Data inválida. Use o formato AAAA-MM-DD"`, `"Perfil inválido"`, `"O registro deve ser um ID (UUID) válido"`), ou `dateFrom` depois de `dateTo` |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                               |

---

### Faturamento

Apuração do faturamento sobre os **atendimentos concluídos** (`COMPLETED`): agendamentos em qualquer outro status não entram no valor. O valor de cada atendimento é o preço copiado do serviço no momento do agendamento, então mudar o preço de um serviço depois não altera o faturamento já apurado. Todas as rotas de `/billing` são **só para `ADMIN`** (os demais recebem `403`).

Não há tabela de faturamento: os números são calculados na hora, a partir dos agendamentos. A consulta e o relatório usam o mesmo cálculo, então o relatório em PDF sempre reproduz exatamente os valores da consulta do mesmo período.

**Parâmetros de query** (os mesmos nas duas rotas):

| Parâmetro  | Tipo | Obrigatório | Descrição                                                       |
| ---------- | ---- | ----------- | --------------------------------------------------------------- |
| `dateFrom` | data | Sim         | Primeiro dia do período, `AAAA-MM-DD` (inclusive)               |
| `dateTo`   | data | Sim         | Último dia do período, `AAAA-MM-DD` (inclusive). Até 366 dias. |

**Como os números são calculados:**

| Campo                         | Cálculo                                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `summary.total`               | Soma dos valores dos agendamentos concluídos com data no período                                                                         |
| `summary.completed`           | Quantidade de agendamentos concluídos                                                                                                    |
| `summary.averageTicket`       | `total ÷ completed` (0 sem atendimentos)                                                                                                 |
| `summary.cancellationRate`    | `canceled ÷ appointments`, em %: cancelados sobre **todos** os agendamentos do período, de qualquer status                               |
| `comparison`                  | O mesmo cálculo no **período anterior**: o mês anterior, quando o período é um mês inteiro (maio → abril); senão, o mesmo número de dias logo antes. `totalChange` e `averageTicketChange` são variações em %, `null` quando o período anterior não tem base; `completedChange` é a diferença de atendimentos |
| `weeks`                       | Blocos de 7 dias a partir do primeiro dia do período (`Sem 1` = dias 1 a 7; a última semana termina no fim do período). `best` marca a semana de maior faturamento |
| `byService`, `byProfessional`, `byCategory` | Faturamento agrupado, do maior para o menor, com `share` = participação no total do período, em %                          |

---

#### `GET /billing`

Consulta o faturamento do período. Apenas `ADMIN`.

```bash
curl "http://localhost:3000/billing?dateFrom=2026-05-01&dateTo=2026-05-31" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`** (encurtada: um item por agrupamento e duas semanas):

```json
{
  "period": { "dateFrom": "2026-05-01", "dateTo": "2026-05-31" },
  "summary": {
    "total": 18430,
    "completed": 161,
    "averageTicket": 114.47,
    "canceled": 9,
    "appointments": 170,
    "cancellationRate": 5.3
  },
  "comparison": {
    "period": { "dateFrom": "2026-04-01", "dateTo": "2026-04-30" },
    "totalChange": 12.4,
    "completedChange": 19,
    "averageTicketChange": -0.9
  },
  "weeks": [
    { "label": "Sem 1", "dateFrom": "2026-05-01", "dateTo": "2026-05-07", "total": 3120, "completed": 27, "best": false },
    { "label": "Sem 4", "dateFrom": "2026-05-22", "dateTo": "2026-05-28", "total": 4690, "completed": 41, "best": true }
  ],
  "byService": [
    { "id": "b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04", "name": "Coloração completa", "completed": 28, "total": 6160, "share": 33.4 }
  ],
  "byProfessional": [
    { "id": "d5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a", "name": "Kenji Kishimoto", "completed": 64, "total": 8210, "share": 44.5 }
  ],
  "byCategory": [
    { "id": "4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63", "name": "Cabelo", "completed": 141, "total": 17315, "share": 93.9 }
  ]
}
```

Sem atendimentos no período, os totais vêm zerados, as listas de agrupamento vêm vazias e nenhuma semana tem `"best": true`.

**Erros:**

| Status | Quando                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------- |
| `400`  | Data ausente ou inválida (`"Data inicial inválida. Use o formato AAAA-MM-DD"`)                           |
| `400`  | `dateFrom` depois de `dateTo` (`"A data inicial não pode ser depois da data final"`)                     |
| `400`  | Período maior que 366 dias (`"O período pode ter no máximo 366 dias"`)                                    |
| `403`  | Usuário sem permissão (`RECEPTIONIST` ou `PROFESSIONAL`)                                                 |

---

#### `GET /billing/report`

Gera o **relatório de faturamento em PDF** (A4) do período, para baixar. Traz exatamente os valores de [`GET /billing`](#get-billing) para o mesmo período, mais o período de apuração, a data de emissão e o administrador responsável. Apenas `ADMIN`.

O PDF mostra os indicadores (faturamento total, concluídos, ticket médio e cancelamentos, com a comparação), o faturamento por semana e a tabela por serviço com a participação de cada um. Se a tabela não couber numa página, continua na seguinte. Cada página tem no rodapé "Página X de Y" e a data e hora de emissão, no fuso do salão.

Cada relatório gerado fica registrado na [auditoria](#auditoria) (módulo `Faturamento`, ação `Gerar relatório`), com o período, a quantidade de atendimentos e o total. O PDF não fica salvo na API: para ter de novo, gere outra vez.

```bash
curl "http://localhost:3000/billing/report?dateFrom=2026-05-01&dateTo=2026-05-31" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -o faturamento.pdf
```

**Resposta `200 OK`:** o arquivo PDF, com os cabeçalhos:

| Cabeçalho             | Valor                                                                  |
| --------------------- | ---------------------------------------------------------------------- |
| `Content-Type`        | `application/pdf`                                                      |
| `Content-Disposition` | `attachment; filename="faturamento-2026-05-01-a-2026-05-31.pdf"`       |
| `Cache-Control`       | `no-store`                                                             |

> No front-end, peça a rota com `fetch` (enviando o token), leia a resposta como `blob` e ofereça o download, ou abra o PDF numa nova aba com `URL.createObjectURL`. Um link comum (`<a href>`) não envia o token e recebe `401`.

**Erros:** os mesmos de [`GET /billing`](#get-billing). Os erros vêm em JSON, como nas demais rotas.

## Padrão de erros

Todos os erros seguem o mesmo formato JSON:

```json
{
  "message": "Usuário não encontrado",
  "error": "Not Found",
  "statusCode": 404
}
```

Em erros de validação (`400`), `message` é uma lista com um item por problema encontrado:

```json
{
  "message": ["Nome com caracteres inválidos", "E-mail inválido", "Perfil inválido"],
  "error": "Bad Request",
  "statusCode": 400
}
```

Alguns erros trazem campos extras além desses três, sempre documentados na rota. Hoje é o caso do `409` de [`PATCH /users/:id`](#resposta-409-ao-inativar-profissional-com-agendamentos-futuros) ao inativar um profissional com agendamentos futuros, que traz a relação deles em `appointments`.

| Status                      | Significado                                                                  |
| --------------------------- | ---------------------------------------------------------------------------- |
| `200 OK`                    | Sucesso                                                                      |
| `201 Created`               | Recurso criado                                                               |
| `204 No Content`            | Sucesso, sem corpo de resposta                                               |
| `400 Bad Request`           | Dados inválidos, token inválido ou regra de negócio violada                  |
| `401 Unauthorized`          | Sem autenticação, token inválido, sessão encerrada ou credenciais incorretas |
| `403 Forbidden`             | Sem permissão para a rota                                                    |
| `404 Not Found`             | Recurso não encontrado                                                       |
| `409 Conflict`              | Conflito com o estado atual (ex.: e-mail já cadastrado)                      |
| `429 Too Many Requests`     | Limite de requisições excedido                                               |
| `500 Internal Server Error` | Erro inesperado no servidor                                                  |
| `503 Service Unavailable`   | Banco de dados indisponível (`GET /health`)                                  |

### Regras gerais de validação

- **Nenhum campo aceita emojis.** A resposta é `400` com `"<Campo> com caracteres inválidos"`, por exemplo `"Nome com caracteres inválidos"`.
- **Nomes seguem duas regras diferentes, de propósito:**
  - **Nome de pessoa** ([usuários](#post-users) e [clientes](#post-customers)): só letras (com ou sem acento), espaços, hífen, apóstrofo e ponto. **Números são recusados** (`"Ana 2"` → `"Nome com caracteres inválidos"`).
  - **Nome de item do catálogo** ([categorias](#post-categories), [especialidades](#post-specialties), [serviços](#post-services)): letras, **números**, espaços e `& / - + . , ( )`, com ao menos uma letra, para aceitar nomes como `"Luzes 3D"` ou `"Unhas & Pés"`.
- Campos que não existem no DTO são descartados.
- Erros internos (`500`) nunca expõem detalhes técnicos na resposta: `message` é sempre `"Ocorreu um erro inesperado. Tente novamente em instantes."`.
- O texto de `message` pode ir direto para a tela: as mensagens são em português, sem nome de campo, rota ou termo técnico. Erros de campos aninhados (ex.: `professional.specialtyIds`, `timeRanges[0].startTime`) vêm só com a mensagem, sem o caminho do campo, e uma mensagem repetida por vários itens de uma lista aparece uma vez só.
- Os erros gerados pelo próprio framework também vêm em português: rota inexistente (`404` `"Recurso não encontrado"`), JSON malformado (`400` `"Os dados enviados são inválidos"`), corpo grande demais (`413` `"Os dados enviados são grandes demais"`) e limite de requisições (`429`, veja [rate limiting](#paginação-filtros-e-rate-limiting)).

## Paginação, filtros e rate limiting

**Paginação e filtros:** `GET /customers`, `GET /categories`, `GET /specialties` e `GET /services` são paginados e aceitam busca. Os parâmetros são `search`, `page` (padrão `1`) e `limit` (padrão `20`, máximo `100`), e a resposta traz os itens em `data` e a paginação em `meta` (`page`, `limit`, `total` e `totalPages`). Veja [`GET /customers`](#get-customers), [`GET /categories`](#get-categories), [`GET /specialties`](#get-specialties) e [`GET /services`](#get-services).

`GET /customers` também aceita `sort`: `name` (padrão, ordem alfabética) ou `lastVisit` (última visita concluída, da mais recente para a mais antiga, com quem nunca concluiu uma visita no fim).

`GET /services` também filtra por categoria (`categoryId`), especialidade (`specialtyId`) e status (`active=true` ou `active=false`). Os filtros podem ser combinados.

`GET /notifications` é paginado e filtra por lidas (`read`) e por tipo (`type`), das mais novas para as mais antigas. Veja [`GET /notifications`](#get-notifications).

`GET /audit-logs` é paginado e filtra por usuário, perfil do usuário, módulo, ação, registro afetado (`targetId`) e período, dos registros mais novos para os mais antigos. Veja [`GET /audit-logs`](#get-audit-logs).

`GET /appointments` também é paginado, mas não tem busca por texto: filtra por dia (`date`), período (`dateFrom` e `dateTo`), profissional, cliente, serviço e status, e ordena por data e horário. Veja [`GET /appointments`](#get-appointments).

`GET /customers/:id/history` é paginado (`page` e `limit`, sem busca) e traz os atendimentos concluídos do mais recente para o mais antigo; o `summary` soma todo o histórico, independente da página. Veja [`GET /customers/:id/history`](#get-customersidhistory).

`GET /users` é paginado (`page` e `limit`, sem busca nem filtros), em ordem alfabética de nome. Veja [`GET /users`](#get-users).

`GET /professionals` também não é paginado: retorna todos os profissionais ativos e filtra por serviço (`serviceId`), especialidade (`specialtyId`) e nome (`search`), combináveis. Veja [`GET /professionals`](#get-professionals).

**Rate limiting:** os limites são contados por IP, a cada minuto.

| Rota                          | Limite                 |
| ----------------------------- | ---------------------- |
| `POST /auth/login`            | 5 requisições/minuto   |
| `POST /auth/change-password`  | 5 requisições/minuto   |
| `POST /auth/first-access`     | 5 requisições/minuto   |
| `POST /auth/reset-password`   | 5 requisições/minuto   |
| `POST /auth/forgot-password`  | 3 requisições/minuto   |
| `POST /users/:id/first-access-link` | 5 requisições/minuto |
| Demais rotas                  | 100 requisições/minuto |

Além do limite por IP, o login tem um **bloqueio por e-mail**: após 5 falhas para o mesmo e-mail em 15 minutos, novas tentativas com ele são recusadas com `429` por 15 minutos, de qualquer IP. Esse `429` não traz `Retry-After`; a mensagem diz quantos minutos faltam. Veja [`POST /auth/login`](#post-authlogin).

A recuperação de senha também tem um **limite por e-mail**: no máximo 1 link a cada 5 minutos para o mesmo e-mail, de qualquer IP. Esse limite não responde `429`: os pedidos feitos antes disso recebem a resposta de sempre, sem gerar token, para não revelar quais e-mails estão cadastrados. Veja [`POST /auth/forgot-password`](#post-authforgot-password).

Há ainda um **limite global de operações de senha**: com 32 conferências ou gravações de senha em andamento ao mesmo tempo (de todos os IPs somados), as próximas são recusadas na hora com `429` e a mensagem `"Muitas operações de senha em andamento. Tente novamente em alguns segundos."`, sem `Retry-After`. Vale para `POST /auth/login`, `POST /auth/change-password`, `POST /auth/first-access`, `POST /auth/reset-password` e `POST /users`. Veja [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha).

Ao passar do limite por IP, a API responde `429` com o cabeçalho `Retry-After` (em segundos):

```json
{
  "statusCode": 429,
  "message": "Muitas requisições em pouco tempo. Aguarde um instante e tente novamente.",
  "error": "Too Many Requests"
}
```

> Se a API rodar atrás de um proxy (Nginx, load balancer), configure `TRUST_PROXY`. Sem isso, todos os clientes aparecem com o IP do proxy e dividem o mesmo limite.
