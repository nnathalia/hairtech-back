# Rotas da API

Referência de todas as rotas, com parâmetros, exemplos de requisição e resposta e códigos de erro. Também descreve o padrão de erros, a paginação, os filtros e o rate limiting.

← [Voltar ao README](../README.md)

## Índice

| Recurso                                    | Rotas                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Saúde](#saúde)                            | [`GET /health`](#get-health)                                                                                                                                                                                                                                                                     |
| [Autenticação](#endpoints-de-autenticação) | [`POST /auth/login`](#post-authlogin)<br>[`GET /auth/me`](#get-authme)<br>[`POST /auth/logout`](#post-authlogout)<br>[`POST /auth/first-access`](#post-authfirst-access)<br>[`POST /auth/forgot-password`](#post-authforgot-password)<br>[`POST /auth/reset-password`](#post-authreset-password) |
| [Usuários](#usuários)                      | [`POST /users`](#post-users)<br>[`GET /users`](#get-users)<br>[`PATCH /users/:id`](#patch-usersid)<br>[`DELETE /users/:id`](#delete-usersid)                                                                                                                                                     |
| [Clientes](#clientes)                      | [`POST /customers`](#post-customers)<br>[`GET /customers`](#get-customers)<br>[`GET /customers/:id`](#get-customersid)<br>[`PATCH /customers/:id`](#patch-customersid)<br>[`DELETE /customers/:id`](#delete-customersid)                                                                         |
| [Categorias](#categorias)                  | [`POST /categories`](#post-categories)<br>[`GET /categories`](#get-categories)<br>[`GET /categories/:id`](#get-categoriesid)<br>[`PATCH /categories/:id`](#patch-categoriesid)<br>[`DELETE /categories/:id`](#delete-categoriesid)                                                               |
| [Especialidades](#especialidades)          | [`POST /specialties`](#post-specialties)<br>[`GET /specialties`](#get-specialties)<br>[`GET /specialties/:id`](#get-specialtiesid)<br>[`PATCH /specialties/:id`](#patch-specialtiesid)<br>[`DELETE /specialties/:id`](#delete-specialtiesid)                                                     |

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
    "active": true
  }
}
```

| Campo       | Descrição                                                                                 |
| ----------- | ----------------------------------------------------------------------------------------- |
| `expiresIn` | Validade do token em segundos: `86400` (24 horas) ou `2592000` (30 dias) com `rememberMe` |

> Com "manter conectado", o front-end deve guardar o token de forma persistente (ex.: `localStorage`), para continuar logado depois de fechar o navegador. Sem ele, pode guardar só durante a sessão do navegador (ex.: `sessionStorage`).

**Erros:**

| Status | Quando                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------- |
| `400`  | E-mail ou senha em formato inválido, ou `rememberMe` que não seja booleano (`"Manter conectado inválido"`) |
| `401`  | E-mail ou senha incorretos (`"E-mail ou senha inválidos"`)                                                 |
| `403`  | Usuário inativo                                                                                            |
| `429`  | Mais de 5 tentativas por minuto                                                                            |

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
  "active": true
}
```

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

#### `POST /auth/first-access`

Define a senha no primeiro acesso, usando o token gerado no cadastro. Rota pública.

**Body:**

| Campo      | Tipo   | Obrigatório | Descrição                                                                  |
| ---------- | ------ | ----------- | -------------------------------------------------------------------------- |
| `token`    | string | Sim         | Token de primeiro acesso (64 caracteres hexadecimais)                      |
| `password` | string | Sim         | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha) |

```bash
curl -X POST http://localhost:3000/auth/first-access \
  -H "Content-Type: application/json" \
  -d '{"token": "4f8a1c2e9b7d3a6f0e5c8b1d2a9f7e3c6b0d4a8e1f5c9b2d7a3e6f0c8b4d1a2e", "password": "Cabelo@2026"}'
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                                                          |
| ------ | ----------------------------------------------------------------------------------------------- |
| `400`  | Senha fora das regras, ou token inválido, expirado ou já usado (`"Token inválido ou expirado"`) |
| `429`  | Mais de 5 tentativas por minuto                                                                 |

---

#### `POST /auth/forgot-password`

Solicita a recuperação de senha. Rota pública.

A resposta é sempre a mesma, exista o e-mail ou não, para não revelar quais e-mails estão cadastrados. Usuários inativos não recebem token.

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

> Com `NODE_ENV=development`, a resposta inclui também o campo `token` (quando o usuário existe e está ativo), para testar sem envio de e-mail.

**Erros:**

| Status | Quando                            |
| ------ | --------------------------------- |
| `400`  | E-mail em formato inválido        |
| `429`  | Mais de 3 solicitações por minuto |

---

#### `POST /auth/reset-password`

Define uma nova senha usando o token de recuperação. Rota pública.

**Body:**

| Campo      | Tipo   | Obrigatório | Descrição                                                                  |
| ---------- | ------ | ----------- | -------------------------------------------------------------------------- |
| `token`    | string | Sim         | Token de recuperação (64 caracteres hexadecimais)                          |
| `password` | string | Sim         | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha) |

```bash
curl -X POST http://localhost:3000/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"token": "d2b6f0a4c8e1b5d9f3a7c0e4b8d2f6a1c5e9b3d7f0a4c8e2b6d1f5a9c3e7b0d4", "password": "Tesoura#2027"}'
```

**Resposta `204 No Content`:** sem corpo.

**Erros:**

| Status | Quando                                                         |
| ------ | -------------------------------------------------------------- |
| `400`  | Senha fora das regras, ou token inválido, expirado ou já usado |
| `429`  | Mais de 5 tentativas por minuto                                |

---

### Usuários

Todas as rotas de `/users` exigem autenticação com perfil **`ADMIN`**. Sem token, respondem `401`; com outro perfil, `403`.

#### `POST /users`

Cria um usuário e gera o token de primeiro acesso para ele definir a senha.

**Body:**

| Campo   | Tipo   | Obrigatório | Descrição                                                                                                                      |
| ------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `name`  | string | Sim         | De 2 a 120 caracteres. Apenas letras (com ou sem acento), espaços, hífen, apóstrofo e ponto. Espaços repetidos são unificados. |
| `email` | string | Sim         | E-mail válido, até 160 caracteres, sem acentos. É gravado em minúsculas.                                                       |
| `role`  | string | Sim         | `ADMIN`, `RECEPTIONIST` ou `PROFESSIONAL`                                                                                      |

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
    "active": true
  },
  "firstAccessToken": "4f8a1c2e9b7d3a6f0e5c8b1d2a9f7e3c6b0d4a8e1f5c9b2d7a3e6f0c8b4d1a2e"
}
```

> O campo `firstAccessToken` só aparece com `NODE_ENV=development`.

**Erros:**

| Status | Quando                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------- |
| `400`  | Campos inválidos (ex.: `"Nome com caracteres inválidos"`, `"E-mail inválido"`, `"Perfil inválido"`) |
| `409`  | E-mail já cadastrado                                                                                |

---

#### `GET /users`

Lista todos os usuários, em ordem alfabética de nome.

**Parâmetros:** nenhum.

```bash
curl http://localhost:3000/users \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:**

```json
[
  {
    "id": "3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f",
    "name": "Administrador",
    "email": "admin@exemplo.com",
    "role": "ADMIN",
    "active": true
  },
  {
    "id": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
    "name": "Ana Souza",
    "email": "ana.souza@exemplo.com",
    "role": "RECEPTIONIST",
    "active": true
  }
]
```

---

#### `PATCH /users/:id`

Edita o nome, o e-mail, a senha e/ou o status do usuário. Envie só os campos que vão mudar; pelo menos um é obrigatório. O perfil (`role`) não é editável: se for enviado, é ignorado.

- **Inativar** (`"active": false`) bloqueia o acesso na hora. Os dados são mantidos, e o usuário pode ser reativado com `"active": true`.
- **Trocar a senha ou inativar** encerra todas as sessões abertas do usuário (ele precisa fazer login de novo) e invalida os tokens pendentes de primeiro acesso e de recuperação de senha. Veja [Sessões](autenticacao.md#sessões).

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do usuário |

**Body** (todos opcionais, pelo menos um):

| Campo      | Tipo    | Descrição                                                                      |
| ---------- | ------- | ------------------------------------------------------------------------------ |
| `name`     | string  | Mesmas regras do cadastro (`POST /users`)                                      |
| `email`    | string  | Mesmas regras do cadastro. Não pode pertencer a outro usuário.                 |
| `password` | string  | Nova senha, seguindo as [regras de senha](autenticacao.md#regras-de-senha)     |
| `active`   | boolean | `false` inativa e `true` reativa. Precisa ser booleano (`"false"` é recusado). |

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
  "active": true
}
```

Outros exemplos de body:

```json
{ "password": "Tesoura#2027" }
```

```json
{ "active": false }
```

**Erros:**

| Status | Quando                                                                                                                                                           |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | ID ou campos inválidos (ex.: `"Status inválido"`), nenhum campo enviado (`"Informe ao menos um campo para atualizar"`), ou tentativa de inativar a própria conta |
| `404`  | Usuário não encontrado                                                                                                                                           |
| `409`  | O e-mail já pertence a outro usuário                                                                                                                             |

> O administrador pode editar o próprio nome, e-mail e senha, mas não pode inativar a própria conta. Se trocar a própria senha, a sessão atual dele também é encerrada.

---

#### `DELETE /users/:id`

Exclui o usuário permanentemente, junto com os tokens dele. **Não pode ser desfeito.**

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

### Clientes

Todas as rotas de `/customers` exigem autenticação. Qualquer usuário logado pode consultar; cadastrar, editar e excluir é só para `ADMIN` e `RECEPTIONIST` (os demais recebem `403`). Veja [Perfis e permissões](autenticacao.md#perfis-e-permissões).

Os exemplos usam a cliente **Mariana Costa** (id `2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74`, telefone `11987654321`).

**Campos do cliente:**

| Campo       | Tipo           | Obrigatório | Regras                                                                                                                                                                                  |
| ----------- | -------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`      | string         | Sim         | Mesmas regras do nome de usuário: de 2 a 120 caracteres, apenas letras, espaços, hífen, apóstrofo e ponto.                                                                              |
| `phone`     | string         | Sim         | Telefone brasileiro com DDD, fixo ou celular. Aceita formatos como `(11) 98765-4321` ou `+55 11 98765-4321` e é gravado **só com os dígitos** (`11987654321`). Único entre os clientes. |
| `birthDate` | string ou null | Não         | Formato `AAAA-MM-DD`, entre 1900 e hoje.                                                                                                                                                |
| `notes`     | string ou null | Não         | Observações livres, até 1000 caracteres.                                                                                                                                                |

> Como o telefone é gravado só com os dígitos, `(11) 98765-4321` e `11987654321` são o mesmo telefone e não podem ser cadastrados duas vezes. Cabe ao front-end formatar o número na exibição.

#### `POST /customers`

Cadastra um cliente. Apenas `ADMIN` e `RECEPTIONIST`.

**Body:** os [campos do cliente](#clientes).

```bash
curl -X POST http://localhost:3000/customers \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Mariana Costa", "phone": "(11) 98765-4321", "birthDate": "1990-05-17", "notes": "Prefere atendimento pela manhã."}'
```

**Resposta `201 Created`:**

```json
{
  "id": "2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74",
  "name": "Mariana Costa",
  "phone": "11987654321",
  "birthDate": "1990-05-17",
  "notes": "Prefere atendimento pela manhã."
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

Lista os clientes em ordem alfabética, com paginação e busca opcional. Qualquer usuário logado.

**Parâmetros de query:**

| Parâmetro | Tipo    | Padrão | Descrição                                                                                                                                                                     |
| --------- | ------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`  | string  | —      | Parte do nome ou do telefone. No nome, ignora maiúsculas e acentos (`joao` encontra `João Conceição`). No telefone, ignora a formatação (`(11) 9876` encontra `11987654321`). |
| `page`    | inteiro | `1`    | Página, a partir de 1                                                                                                                                                         |
| `limit`   | inteiro | `20`   | Itens por página, de 1 a 100                                                                                                                                                  |

```bash
curl "http://localhost:3000/customers?search=mari&page=1&limit=20" \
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
      "notes": "Prefere atendimento pela manhã."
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
| `400`  | Parâmetros inválidos (ex.: `"O limite deve ser no máximo 100"`) |

---

#### `GET /customers/:id`

Retorna os dados de um cliente. Qualquer usuário logado.

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do cliente |

```bash
curl http://localhost:3000/customers/2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74 \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**Resposta `200 OK`:** mesmo formato da resposta de `POST /customers`.

**Erros:**

| Status | Quando                 |
| ------ | ---------------------- |
| `400`  | ID inválido            |
| `404`  | Cliente não encontrado |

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
  "notes": null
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

Exclui o cliente permanentemente. **Não pode ser desfeito.** Clientes com histórico ou agendamentos não podem ser excluídos. Apenas `ADMIN` e `RECEPTIONIST`.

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

| Status | Quando                                     |
| ------ | ------------------------------------------ |
| `400`  | ID inválido                                |
| `403`  | Usuário sem permissão (`PROFESSIONAL`)     |
| `404`  | Cliente não encontrado                     |
| `409`  | O cliente possui histórico ou agendamentos |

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

Exclui a categoria permanentemente. **Não pode ser desfeito.** Categorias com serviços vinculados não podem ser excluídas. Apenas `ADMIN`.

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
| `409`  | A categoria possui serviços vinculados                   |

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

Exclui a especialidade permanentemente. **Não pode ser desfeito.** Especialidades em uso não podem ser excluídas. Apenas `ADMIN`.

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
| `409`  | A especialidade está em uso (`"Esta especialidade está em uso e não pode ser excluída"`) |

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

| Status                      | Significado                                                                  |
| --------------------------- | ---------------------------------------------------------------------------- |
| `200 OK`                    | Sucesso                                                                      |
| `201 Created`               | Recurso criado                                                               |
| `204 No Content`            | Sucesso, sem corpo de resposta                                               |
| `400 Bad Request`           | Dados inválidos, token inválido ou regra de negócio violada                  |
| `401 Unauthorized`          | Sem autenticação, token inválido, sessão encerrada ou credenciais incorretas |
| `403 Forbidden`             | Usuário inativo ou sem permissão para a rota                                 |
| `404 Not Found`             | Recurso não encontrado                                                       |
| `409 Conflict`              | Conflito com o estado atual (ex.: e-mail já cadastrado)                      |
| `429 Too Many Requests`     | Limite de requisições excedido                                               |
| `500 Internal Server Error` | Erro inesperado no servidor                                                  |
| `503 Service Unavailable`   | Banco de dados indisponível (`GET /health`)                                  |

### Regras gerais de validação

- **Nenhum campo aceita emojis.** A resposta é `400` com `"<Campo> com caracteres inválidos"`, por exemplo `"Nome com caracteres inválidos"`.
- Campos que não existem no DTO são descartados.
- Erros internos (`500`) nunca expõem detalhes técnicos na resposta.

## Paginação, filtros e rate limiting

**Paginação e filtros:** `GET /customers` e `GET /categories` são paginados e aceitam busca. Os parâmetros são `search`, `page` (padrão `1`) e `limit` (padrão `20`, máximo `100`), e a resposta traz os itens em `data` e a paginação em `meta` (`page`, `limit`, `total` e `totalPages`). Veja [`GET /customers`](#get-customers) e [`GET /categories`](#get-categories).

`GET /users` não é paginado e retorna todos os usuários.

**Rate limiting:** os limites são contados por IP, a cada minuto.

| Rota                         | Limite                 |
| ---------------------------- | ---------------------- |
| `POST /auth/login`           | 5 requisições/minuto   |
| `POST /auth/first-access`    | 5 requisições/minuto   |
| `POST /auth/reset-password`  | 5 requisições/minuto   |
| `POST /auth/forgot-password` | 3 requisições/minuto   |
| Demais rotas                 | 100 requisições/minuto |

Ao passar do limite, a API responde `429` com o cabeçalho `Retry-After` (em segundos):

```json
{
  "statusCode": 429,
  "message": "ThrottlerException: Too Many Requests"
}
```

> Se a API rodar atrás de um proxy (Nginx, load balancer), configure `TRUST_PROXY`. Sem isso, todos os clientes aparecem com o IP do proxy e dividem o mesmo limite.
