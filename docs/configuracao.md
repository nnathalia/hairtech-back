# Configuração e ambiente

Variáveis de ambiente, monitoramento e execução com Docker.

← [Voltar ao README](../README.md)

## Variáveis de ambiente

A API valida o `.env` ao iniciar e não sobe se alguma variável obrigatória estiver ausente ou inválida.

| Variável                  | Descrição                                                                                                                | Obrigatória                      | Exemplo                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------ |
| `NODE_ENV`                | Ambiente: `development`, `test` ou `production`. Se ausente, vale `production`.                                          | Não                              | `development`                                          |
| `PORT`                    | Porta HTTP da API                                                                                                        | Não (padrão `3000`)              | `3000`                                                 |
| `DATABASE_URL`            | URL de conexão com o PostgreSQL                                                                                          | Sim                              | `postgresql://hairtech:senha@localhost:5432/meu_banco` |
| `POSTGRES_USER`           | Usuário do PostgreSQL criado pelo Docker Compose                                                                         | Sim, para o Docker               | `hairtech`                                             |
| `POSTGRES_PASSWORD`       | Senha desse usuário                                                                                                      | Sim, para o Docker               | `senha`                                                |
| `POSTGRES_DB`             | Nome do banco criado pelo Docker Compose                                                                                 | Sim, para o Docker               | `meu_banco`                                            |
| `JWT_SECRET`              | Segredo de assinatura dos tokens. Mínimo de 32 caracteres.                                                               | Sim                              | `9f2c...` (96 caracteres hexadecimais)                 |
| `JWT_EXPIRES_IN`          | Validade do token de login, em segundos                                                                                  | Não (padrão `86400`)             | `86400`                                                |
| `JWT_REMEMBER_EXPIRES_IN` | Validade do token com "manter conectado", em segundos. Não pode ser menor que `JWT_EXPIRES_IN`.                          | Não (padrão `2592000`, 30 dias)  | `2592000`                                              |
| `APP_TIME_ZONE`           | Fuso horário do salão (nome IANA). Define o que é "hoje" e o que já passou ao agendar, independente do fuso do servidor. | Não (padrão `America/Sao_Paulo`) | `America/Sao_Paulo`                                    |
| `CORS_ORIGIN`             | Origens liberadas no CORS, separadas por vírgula. Vazio desliga o CORS.                                                  | Não                              | `http://localhost:5173`                                |
| `TRUST_PROXY`             | Quantos proxies (Nginx, load balancer) ficam na frente da API. Vazio se não houver.                                      | Não                              | `1`                                                    |
| `ADMIN_NAME`              | Nome do administrador criado pelo seed                                                                                   | Não (padrão `Administrador`)     | `Ana Souza`                                            |
| `ADMIN_EMAIL`             | E-mail do administrador criado pelo seed                                                                                 | Sim, para o seed                 | `admin@exemplo.com`                                    |
| `ADMIN_PASSWORD`          | Senha do administrador criado pelo seed. Precisa seguir as [regras de senha](autenticacao.md#regras-de-senha).           | Sim, para o seed                 | `Cabelo@2026`                                          |
| `OBSERVE_APP_KEY`         | Chave do NestJS Observe (veja [Monitoramento](#monitoramento-nestjs-observe))                                            | Não                              | Gerada por `npx @nestjs/observe link`                  |
| `OBSERVE_APP_SECRET`      | Segredo do NestJS Observe. Nunca faça commit nem compartilhe.                                                            | Não                              | Gerado por `npx @nestjs/observe link`                  |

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
