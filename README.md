<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-white.svg">
    <img src="docs/assets/logo.svg" alt="HairTech Studio 1.0" width="280">
  </picture>
</p>

<h1 align="center">HairTech API</h1>

<p align="center">
  <a href="https://github.com/nnathalia/hairtech-back/actions/workflows/ci.yml"><img src="https://github.com/nnathalia/hairtech-back/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/vers%C3%A3o-0.0.1-1F3D34" alt="Versão 0.0.1">
  <img src="https://img.shields.io/badge/licen%C3%A7a-UNLICENSED-lightgrey" alt="Licença UNLICENSED">
  <img src="https://img.shields.io/badge/node-%3E%3D22.12-339933?logo=node.js&logoColor=white" alt="Node.js 22.12 ou superior">
  <img src="https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white" alt="NestJS 12">
</p>

API back-end do sistema HairTech, voltado a salões de beleza. Ela cuida da autenticação, da gestão dos usuários do salão (administradores, recepcionistas e profissionais), do cadastro de clientes e das categorias de serviços. É consumida pelo front-end da aplicação.

**Principais funcionalidades**

- Login com JWT e controle de acesso por perfil (`ADMIN`, `RECEPTIONIST`, `PROFESSIONAL`)
- Primeiro acesso e recuperação de senha com token de uso único
- Cadastro, listagem, edição (nome, e-mail, senha e status) e exclusão de usuários
- Opção "manter conectado" no login (token de 30 dias em vez de 24 horas)
- Logout por dispositivo e encerramento de todas as sessões quando a senha muda ou o usuário é inativado
- Cadastro de clientes com busca por nome ou telefone e paginação
- Cadastro de categorias de serviços, com nome único (sem diferenciar maiúsculas e acentos)
- Verificação de saúde da API e do banco de dados
- Documentação interativa (Scalar/OpenAPI) em ambiente de desenvolvimento

## Sumário

- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e execução local](#instalação-e-execução-local)
- [Configuração](#configuração)
- [Execução com Docker](#execução-com-docker)
- [Autenticação](#autenticação)
- [Referência de endpoints](#referência-de-endpoints)
  - [Saúde](#saúde)
  - [Autenticação](#endpoints-de-autenticação)
  - [Usuários](#usuários)
  - [Clientes](#clientes)
  - [Categorias](#categorias)
- [Padrão de erros](#padrão-de-erros)
- [Paginação, filtros e rate limiting](#paginação-filtros-e-rate-limiting)
- [Testes](#testes)
- [Integração contínua](#integração-contínua)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Licença e contato](#licença-e-contato)

## Tecnologias

| Categoria        | Tecnologia                                            |
| ---------------- | ----------------------------------------------------- |
| Linguagem        | TypeScript                                            |
| Framework        | [NestJS](https://nestjs.com) 12 (Express)             |
| Banco de dados   | PostgreSQL 16                                         |
| ORM e migrations | [Drizzle ORM](https://orm.drizzle.team) + drizzle-kit |
| Autenticação     | JWT (`@nestjs/jwt`) e bcrypt (`bcryptjs`)             |
| Validação        | class-validator e class-transformer                   |
| Segurança        | helmet e `@nestjs/throttler` (rate limiting)          |
| Documentação     | `@nestjs/swagger` + Scalar                            |
| Testes           | Jest e Supertest                                      |
| Qualidade        | oxlint e Prettier                                     |
| CI               | GitHub Actions                                        |
| Monitoramento    | NestJS Observe (`@nestjs/observe`)                    |

## Pré-requisitos

- [Node.js](https://nodejs.org) 22.12 ou superior (ou 20.19+). Os pacotes do NestJS 12 são ESM e exigem essas versões.
- Para rodar os testes (Jest), Node.js 24.9 ou superior. Só a partir dessa versão o Jest carrega os pacotes ESM do NestJS 12. O CI usa o Node 24.
- npm (vem com o Node.js)
- [Docker](https://www.docker.com) com Docker Compose, para subir o PostgreSQL
- Git

## Instalação e execução local

1. Clone o repositório e instale as dependências:

   ```bash
   git clone https://github.com/nnathalia/hairtech-back.git
   cd hairtech-back
   npm install
   ```

2. Crie o arquivo `.env` a partir do exemplo e preencha os valores (veja [Configuração](#configuração)):

   ```bash
   cp .env.example .env
   ```

3. Gere um segredo para o JWT e cole em `JWT_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

4. Suba o PostgreSQL:

   ```bash
   docker compose up -d
   ```

5. Crie as tabelas e o administrador inicial:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   As migrations ativam a extensão `unaccent` do PostgreSQL, usada nas buscas sem acentos e no nome único das categorias. O usuário do banco precisa ter permissão para criar extensões. No Docker Compose do projeto ele já tem; num banco gerenciado (em nuvem), confirme essa permissão ou peça para quem administra o banco ativar a extensão.

6. Inicie a API em modo de desenvolvimento:

   ```bash
   npm run start:dev
   ```

A API sobe em `http://localhost:3000`, e a documentação interativa fica em `http://localhost:3000/docs`. O JSON do OpenAPI fica em `http://localhost:3000/docs/json`, útil para importar no Postman ou no Insomnia.

> A documentação (`/docs`) só existe com `NODE_ENV=development`.

### Scripts disponíveis

| Script                 | O que faz                                 |
| ---------------------- | ----------------------------------------- |
| `npm run start:dev`    | Inicia a API com recarga automática       |
| `npm run start:debug`  | Inicia com recarga automática e debugger  |
| `npm run build`        | Compila para a pasta `dist/`              |
| `npm run start:prod`   | Executa a versão compilada (`dist/main`)  |
| `npm run db:generate`  | Gera uma migration a partir do schema     |
| `npm run db:migrate`   | Aplica as migrations pendentes            |
| `npm run db:seed`      | Cria o administrador inicial              |
| `npm run db:studio`    | Abre o Drizzle Studio para ver o banco    |
| `npm test`             | Roda os testes unitários                  |
| `npm run test:e2e`     | Roda os testes end-to-end                 |
| `npm run test:cov`     | Roda os testes com relatório de cobertura |
| `npm run lint`         | Verifica o código com o oxlint            |
| `npm run format`       | Formata o código com o Prettier           |
| `npm run format:check` | Confere a formatação sem alterar arquivos |
| `npm run ci`           | Roda localmente as verificações do CI     |

## Configuração

A API valida o `.env` ao iniciar e não sobe se alguma variável obrigatória estiver ausente ou inválida.

| Variável                  | Descrição                                                                                       | Obrigatória                     | Exemplo                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------ |
| `NODE_ENV`                | Ambiente: `development`, `test` ou `production`. Se ausente, vale `production`.                 | Não                             | `development`                                          |
| `PORT`                    | Porta HTTP da API                                                                               | Não (padrão `3000`)             | `3000`                                                 |
| `DATABASE_URL`            | URL de conexão com o PostgreSQL                                                                 | Sim                             | `postgresql://hairtech:senha@localhost:5432/meu_banco` |
| `POSTGRES_USER`           | Usuário do PostgreSQL criado pelo Docker Compose                                                | Sim, para o Docker              | `hairtech`                                             |
| `POSTGRES_PASSWORD`       | Senha desse usuário                                                                             | Sim, para o Docker              | `senha`                                                |
| `POSTGRES_DB`             | Nome do banco criado pelo Docker Compose                                                        | Sim, para o Docker              | `meu_banco`                                            |
| `JWT_SECRET`              | Segredo de assinatura dos tokens. Mínimo de 32 caracteres.                                      | Sim                             | `9f2c...` (96 caracteres hexadecimais)                 |
| `JWT_EXPIRES_IN`          | Validade do token de login, em segundos                                                         | Não (padrão `86400`)            | `86400`                                                |
| `JWT_REMEMBER_EXPIRES_IN` | Validade do token com "manter conectado", em segundos. Não pode ser menor que `JWT_EXPIRES_IN`. | Não (padrão `2592000`, 30 dias) | `2592000`                                              |
| `CORS_ORIGIN`             | Origens liberadas no CORS, separadas por vírgula. Vazio desliga o CORS.                         | Não                             | `http://localhost:5173`                                |
| `TRUST_PROXY`             | Quantos proxies (Nginx, load balancer) ficam na frente da API. Vazio se não houver.             | Não                             | `1`                                                    |
| `ADMIN_NAME`              | Nome do administrador criado pelo seed                                                          | Não (padrão `Administrador`)    | `Ana Souza`                                            |
| `ADMIN_EMAIL`             | E-mail do administrador criado pelo seed                                                        | Sim, para o seed                | `admin@exemplo.com`                                    |
| `ADMIN_PASSWORD`          | Senha do administrador criado pelo seed. Precisa seguir as [regras de senha](#regras-de-senha). | Sim, para o seed                | `Cabelo@2026`                                          |
| `OBSERVE_APP_KEY`         | Chave do NestJS Observe (veja [Monitoramento](#monitoramento-nestjs-observe))                   | Não                             | Gerada por `npx @nestjs/observe link`                  |
| `OBSERVE_APP_SECRET`      | Segredo do NestJS Observe. Nunca faça commit nem compartilhe.                                   | Não                             | Gerado por `npx @nestjs/observe link`                  |

> As variáveis `ADMIN_*` só são usadas pelo `npm run db:seed`. Depois de criar o administrador, guarde a senha num gerenciador de senhas e apague `ADMIN_PASSWORD` do `.env`.

### Monitoramento (NestJS Observe)

A API envia traces, erros, consultas ao banco e métricas de execução para o [NestJS Observe](https://observe.nestjs.com). A configuração fica em `src/config/observe.ts`.

- Para ativar, rode `npx @nestjs/observe link` na pasta do projeto. O comando abre a aprovação no navegador e grava `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` no `.env`.
- Sem as chaves, a API funciona normalmente e não envia nada; só registra um aviso no log ao iniciar.
- Com `NODE_ENV=test` (testes automatizados e CI), o monitoramento fica desligado.
- Os dados aparecem no painel em `https://observe.nestjs.com/dashboard`, com o serviço `hairtech-api`.
- Os valores das consultas SQL são removidos antes do envio, e o corpo das requisições não é enviado.

## Execução com Docker

O `docker-compose.yml` sobe apenas o **PostgreSQL 16**. A API roda localmente com Node.js.

```bash
docker compose up -d     # sobe o banco em segundo plano
docker compose ps        # confere se está rodando
docker compose down      # para o banco (os dados ficam no volume pgdata)
```

- O banco escuta só em `127.0.0.1:5432`, então não fica acessível pela rede.
- O container recebe apenas `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`, lidos do `.env`.

> 🚧 **Em desenvolvimento:** a API ainda não tem imagem Docker própria. Ela será criada junto com o deploy em produção.

## Autenticação

A API usa **JWT (Bearer token)**.

1. Faça login em `POST /auth/login` com e-mail e senha.
2. Guarde o `accessToken` da resposta.
3. Envie o token no cabeçalho `Authorization` de todas as rotas protegidas:

```bash
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

- O token vale por `JWT_EXPIRES_IN` segundos (padrão: 24 horas). Com **"manter conectado"** (`"rememberMe": true` no login), vale por `JWT_REMEMBER_EXPIRES_IN` (padrão: 30 dias). A resposta do login informa a validade em `expiresIn`.
- Mesmo com "manter conectado", o token deixa de valer na hora no logout, na troca de senha ou na inativação do usuário (veja [Sessões](#sessões)).
- A cada requisição, a API confere no banco se o usuário segue ativo e qual é o perfil atual. Um usuário inativado perde o acesso na hora, mesmo com o token ainda válido.
- Rotas sem token, ou com token inválido ou expirado, respondem `401`.
- Rotas que exigem outro perfil respondem `403`.

### Sessões

Cada login gera um token próprio, então o mesmo usuário pode estar logado em vários dispositivos ao mesmo tempo (cada um é uma sessão). Uma sessão termina quando:

| Situação                                                                                                            | Sessões encerradas             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| O usuário faz [logout](#post-authlogout) (`POST /auth/logout`)                                                      | Só a do dispositivo que saiu   |
| O administrador troca a senha ou inativa o usuário (`PATCH /users/:id`)                                             | Todas, em qualquer dispositivo |
| O usuário define a senha no primeiro acesso ou a redefine (`POST /auth/first-access` e `POST /auth/reset-password`) | Todas, em qualquer dispositivo |
| O token expira (24 horas, ou 30 dias com "manter conectado")                                                        | Só a daquele token             |

Um token de uma sessão encerrada recebe `401` com a mensagem `"Sessão encerrada. Faça login novamente"`. O front-end deve tratar essa resposta levando o usuário de volta à tela de login. Reativar um usuário não traz de volta as sessões antigas.

> Tokens emitidos antes da versão com logout não têm o identificador de sessão e também recebem esse `401`. Basta fazer login de novo.

### Perfis e permissões

| Rota                                                   | Pública | Qualquer usuário logado | `ADMIN` e `RECEPTIONIST` | Apenas `ADMIN` |
| ------------------------------------------------------ | :-----: | :---------------------: | :----------------------: | :------------: |
| `GET /health`                                          |    ✓    |                         |                          |                |
| `POST /auth/login`                                     |    ✓    |                         |                          |                |
| `POST /auth/first-access`                              |    ✓    |                         |                          |                |
| `POST /auth/forgot-password`                           |    ✓    |                         |                          |                |
| `POST /auth/reset-password`                            |    ✓    |                         |                          |                |
| `GET /auth/me`                                         |         |            ✓            |                          |                |
| `POST /auth/logout`                                    |         |            ✓            |                          |                |
| `GET /customers` e `GET /customers/:id`                |         |            ✓            |                          |                |
| `POST /customers`, `PATCH` e `DELETE /customers/:id`   |         |                         |            ✓             |                |
| `GET /categories` e `GET /categories/:id`              |         |            ✓            |                          |                |
| `POST /categories`, `PATCH` e `DELETE /categories/:id` |         |                         |                          |       ✓        |
| `/users` (todas)                                       |         |                         |                          |       ✓        |

Profissionais (`PROFESSIONAL`) podem consultar os clientes, para saber quem vão atender, mas não podem cadastrar, editar nem excluir. As categorias organizam o catálogo do salão: todos consultam, mas só o administrador gerencia.

### Fluxo de senha

Um usuário novo não recebe senha. O fluxo é:

1. O administrador cadastra o usuário em `POST /users`. A API gera um **token de primeiro acesso**, válido por **72 horas**.
2. O usuário define a própria senha em `POST /auth/first-access`, usando esse token.
3. Se esquecer a senha, o usuário pede um **token de recuperação** em `POST /auth/forgot-password`, válido por **1 hora**, e define uma nova em `POST /auth/reset-password`.

Os tokens são de uso único, e pedir um novo token invalida os anteriores do mesmo tipo. Definir ou redefinir a senha também [encerra as sessões abertas](#sessões) do usuário.

O administrador também pode definir uma nova senha para o usuário em `PATCH /users/:id`.

> 🚧 **Em desenvolvimento:** o envio dos tokens por e-mail ainda não foi implementado.
>
> - Com `NODE_ENV=development`, a API devolve o token na própria resposta: no campo `firstAccessToken` de `POST /users` e no campo `token` de `POST /auth/forgot-password`. O front-end pode usar esses campos para testar o fluxo.
> - Em produção esses campos não existem. Até o envio por e-mail ficar pronto, o usuário não recebe o token, e o primeiro acesso e a recuperação de senha não funcionam fora do ambiente de desenvolvimento.

### Regras de senha

- Mínimo de **8 caracteres** (máximo de 72 bytes)
- Pelo menos **uma letra maiúscula**
- Pelo menos **um número**
- Pelo menos **um caractere especial** (ex.: `! @ # $ %`)
- **Sem emojis**

Exemplos válidos: `Cabelo@2026`, `Ação#2026`, `Minha Senha 1!`.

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

| Campo      | Tipo   | Obrigatório | Descrição                                                   |
| ---------- | ------ | ----------- | ----------------------------------------------------------- |
| `token`    | string | Sim         | Token de primeiro acesso (64 caracteres hexadecimais)       |
| `password` | string | Sim         | Nova senha, seguindo as [regras de senha](#regras-de-senha) |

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

| Campo      | Tipo   | Obrigatório | Descrição                                                   |
| ---------- | ------ | ----------- | ----------------------------------------------------------- |
| `token`    | string | Sim         | Token de recuperação (64 caracteres hexadecimais)           |
| `password` | string | Sim         | Nova senha, seguindo as [regras de senha](#regras-de-senha) |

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
- **Trocar a senha ou inativar** encerra todas as sessões abertas do usuário (ele precisa fazer login de novo) e invalida os tokens pendentes de primeiro acesso e de recuperação de senha. Veja [Sessões](#sessões).

**Parâmetros de rota:**

| Parâmetro | Tipo | Descrição     |
| --------- | ---- | ------------- |
| `id`      | UUID | ID do usuário |

**Body** (todos opcionais, pelo menos um):

| Campo      | Tipo    | Descrição                                                                      |
| ---------- | ------- | ------------------------------------------------------------------------------ |
| `name`     | string  | Mesmas regras do cadastro (`POST /users`)                                      |
| `email`    | string  | Mesmas regras do cadastro. Não pode pertencer a outro usuário.                 |
| `password` | string  | Nova senha, seguindo as [regras de senha](#regras-de-senha)                    |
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

Todas as rotas de `/customers` exigem autenticação. Qualquer usuário logado pode consultar; cadastrar, editar e excluir é só para `ADMIN` e `RECEPTIONIST` (os demais recebem `403`). Veja [Perfis e permissões](#perfis-e-permissões).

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

## Testes

```bash
npm test              # testes unitários
npm run test:e2e      # testes end-to-end
npm run test:cov      # testes unitários com cobertura
```

- Os **testes unitários** (`src/**/*.spec.ts`) cobrem as regras de senha, a detecção de emojis, a edição de usuários (campos, permissões, e-mail duplicado e encerramento de sessões), a validação do body de edição, o guard de JWT (logout por dispositivo, sessões encerradas, tokens sem identificador e usuários inativos), a normalização e validação de telefones brasileiros e a validação dos dados de clientes (campos, datas de nascimento e paginação), o login (validade do token com e sem "manter conectado", identificador por dispositivo e mensagens de erro) a validação das variáveis de ambiente, a configuração do monitoramento (chaves lidas do ambiente e desligado nos testes) e a validação das categorias (nomes aceitos e recusados, descrição e paginação compartilhada).
- Os **testes e2e** (`test/*.e2e-spec.ts`) cobrem o `GET /health` e a garantia de que erros de banco não expõem dados nos logs.
- Os testes e2e usam um banco simulado, então não precisam do PostgreSQL rodando.

Para conferir a qualidade do código, rode também:

```bash
npm run lint
npm run format:check
npm run build
```

## Integração contínua

Todo pull request para a `main` passa pelo workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) (GitHub Actions). O merge só é liberado quando o check `ci` passa.

Para economizar minutos do GitHub Actions, o CI é um job só e cada verificação roda **apenas sobre o que o PR mudou** (regras em [`scripts/ci/changes.mjs`](scripts/ci/changes.mjs)):

| Verificação                                                             | Quando roda                                                                                                                    |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Docs                                                                    | Sempre. Leva segundos.                                                                                                         |
| Formatação (Prettier) e lint (oxlint)                                   | Só nos arquivos `.ts` alterados em `src/` e `test/`                                                                            |
| Build                                                                   | Sempre que o PR mexe em `src/` ou `test/`. Compila o projeto inteiro, o que pega quebras de tipo em outros módulos             |
| Testes unitários de um módulo (`src/<módulo>/`)                         | Só os testes do módulo alterado ou criado. Os testes dos outros módulos não rodam                                              |
| Testes unitários de código compartilhado                                | Mudança em `src/common`, `src/db`, `src/config`, `app.module.ts` ou `main.ts`: só os testes que importam os arquivos alterados |
| Testes e2e                                                              | Sempre que o PR mexe em `src/` ou `test/`. Sobem o `AppModule` inteiro e garantem que a API inicia, em poucos segundos         |
| Banco: migrações do zero, `drizzle-kit check`, migração pendente e seed | Só quando o PR mexe em `src/db/schema/`, `drizzle/`, `drizzle.config.ts` ou `src/db/seed.ts`. Usa um PostgreSQL 16 descartável |

Mudanças em `package.json`, `package-lock.json`, `jest.config.ts`, `tsconfig*.json`, `nest-cli.json`, `.oxlintrc.json` ou `.prettierrc` rodam **todas** as verificações. Um PR que mexe só em documentação não instala dependências nem roda testes.

**Regras que fazem o CI falhar**

- **Módulo novo sem testes:** uma pasta nova em `src/` precisa ter pelo menos um arquivo `.spec.ts`.
- **API ou configuração sem README:** se o PR mexe em controllers, DTOs, módulos ou no `.env.example` e não atualiza o `README.md`, o CI falha.
- **Variável sem documentação:** toda variável do `.env.example` precisa aparecer na seção [Configuração](#configuração).
- **Schema sem migração:** se o schema mudou e a pasta `drizzle/` não tem a migração correspondente, rode `npm run db:generate` e faça commit dos arquivos gerados.
- Marcadores `<!-- TODO: completar -->` no README geram só um aviso.

**Labels do PR**

| Label       | Efeito                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `full-ci`   | Roda todas as verificações, inclusive todos os testes e o banco. Use em mudanças grandes, ou quando um service usado por outros módulos mudar. |
| `skip-docs` | Libera a regra do README em PRs que não mudam a API (por exemplo, refatorações)                                                                |

**Outros comportamentos**

- PRs em rascunho não rodam o CI. Ele começa quando o PR é marcado como pronto para revisão.
- Um push novo no PR cancela a execução anterior.
- O job tem limite de 10 minutos.
- O resumo de cada execução mostra o que foi verificado.

**Rodando localmente**

`npm run ci` faz as mesmas verificações, exceto e2e e banco, comparando com a `origin/main` e incluindo arquivos ainda não commitados. Para ver só o plano, rode `node scripts/ci/run.mjs plan`.

## Estrutura de pastas

```text
hairtech-back/
├── .github/workflows/ci.yml     # CI dos pull requests (GitHub Actions)
├── docs/assets/                 # Logos (SVG) usados no README e na documentação
├── drizzle/                     # Migrations geradas pelo drizzle-kit
├── src/
│   ├── access-token/            # Tokens de primeiro acesso e recuperação de senha
│   ├── auth/                    # Login, JWT, guards, decorators e regras de senha
│   │   ├── decorators/          # @Public(), @Roles(), @CurrentUser()
│   │   ├── dto/
│   │   ├── guards/              # JwtAuthGuard e RolesGuard (globais)
│   │   ├── password/            # Regras de senha e custo do bcrypt
│   │   └── types/
│   ├── common/                  # Código compartilhado
│   │   ├── decorators/          # @UuidParam() para parâmetros de rota
│   │   ├── dto/                 # Paginação compartilhada (page, limit e meta)
│   │   ├── filters/             # Filtro que remove dados sensíveis dos logs de erro
│   │   ├── pipes/               # Bloqueio de emojis em todos os campos
│   │   └── validators/          # Nomes, e-mail, telefone, data de nascimento, bytes e emojis
│   ├── config/                  # Validação das variáveis de ambiente e configuração do NestJS Observe
│   ├── db/                      # Conexão, schema, seed e tratamento de erros do Postgres
│   │   └── schema/              # Tabelas users, access_tokens, revoked_tokens, customers e categories
│   ├── category/                # Categorias de serviços
│   ├── customer/                # Cadastro de clientes
│   ├── health/                  # Endpoint de saúde
│   ├── user/                    # Gestão de usuários
│   ├── app.module.ts
│   └── main.ts                  # Bootstrap: pipes, helmet, CORS e documentação
├── scripts/ci/                  # Detecção do que o PR mudou e passos do CI
├── test/                        # Testes e2e
├── docker-compose.yml           # PostgreSQL
├── drizzle.config.ts
└── .env.example
```

## Licença e contato

Projeto desenvolvido como Trabalho de Conclusão de Curso (TCC). Não recebe contribuições externas.

Projeto privado (`UNLICENSED`). Todos os direitos reservados.
