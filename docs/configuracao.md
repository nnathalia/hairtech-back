# Configuração e ambiente

Variáveis de ambiente, e-mail, monitoramento e execução com Docker.

← [Voltar ao README](../README.md)

## Variáveis de ambiente

A API valida o `.env` ao iniciar e não sobe se alguma variável obrigatória estiver ausente ou inválida.

| Variável                  | Descrição                                                                                                                | Obrigatória                      | Exemplo                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------------------ |
| `NODE_ENV`                | Ambiente: `development`, `test` ou `production`. Se ausente, vale `production`.                                          | Não                              | `development`                                          |
| `PORT`                    | Porta HTTP da API                                                                                                        | Não (padrão `3000`)              | `3000`                                                 |
| `API_PORT`                | Porta do servidor, em `127.0.0.1`, onde o `docker-compose.prod.yml` expõe a API. Só em produção (veja [Deploy](deploy.md#o-env-do-servidor)). | Não (padrão `3001`)              | `3001`                                                 |
| `DATABASE_URL`            | URL de conexão com o PostgreSQL. Em produção, o host é `postgres`.                                                       | Sim                              | `postgresql://hairtech:senha@localhost:5432/meu_banco` |
| `POSTGRES_USER`           | Usuário do PostgreSQL criado pelo Docker Compose                                                                         | Sim, para o Docker               | `hairtech`                                             |
| `POSTGRES_PASSWORD`       | Senha desse usuário                                                                                                      | Sim, para o Docker               | `senha`                                                |
| `POSTGRES_DB`             | Nome do banco criado pelo Docker Compose                                                                                 | Sim, para o Docker               | `meu_banco`                                            |
| `JWT_SECRET`              | Segredo de assinatura dos tokens. Mínimo de 32 caracteres.                                                               | Sim                              | `9f2c...` (96 caracteres hexadecimais)                 |
| `JWT_EXPIRES_IN`          | Validade do token de login, em segundos                                                                                  | Não (padrão `86400`)             | `86400`                                                |
| `JWT_REMEMBER_EXPIRES_IN` | Validade do token com "manter conectado", em segundos. Não pode ser menor que `JWT_EXPIRES_IN`.                          | Não (padrão `2592000`, 30 dias)  | `2592000`                                              |
| `APP_TIME_ZONE`           | Fuso horário do salão (nome IANA). Define o que é "hoje" e o que já passou ao agendar, independente do fuso do servidor. | Não (padrão `America/Sao_Paulo`) | `America/Sao_Paulo`                                    |
| `CORS_ORIGIN`             | Origens liberadas no CORS, separadas por vírgula. Vazio desliga o CORS.                                                  | Não                              | `http://localhost:5173`                                |
| `TRUST_PROXY`             | Quantos proxies (Nginx, load balancer) ficam na frente da API. Vazio se não houver.                                      | Não                              | `1`                                                    |
| `DOCS_USER`               | Usuário do login da [documentação interativa](deploy.md#documentação-da-api) (`/docs`) fora do desenvolvimento. Preencha junto com `DOCS_PASSWORD`; os dois vazios deixam o `/docs` desligado (404). Em desenvolvimento é ignorado: o `/docs` é livre. | Não                              | `docs`                                                 |
| `DOCS_PASSWORD`           | Senha desse login. Fora do desenvolvimento, mínimo de 16 caracteres. Nunca faça commit nem compartilhe.                 | Não                              | Gerada com `openssl rand -base64 24`                   |
| `UV_THREADPOOL_SIZE`      | Threads do pool do Node (libuv), onde rodam o bcrypt, o DNS e o acesso a arquivos. Veja [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha). | Não (padrão `16`, definido pela API) | `16`                                     |
| `MAIL_HOST`               | Servidor SMTP que envia os e-mails (veja [E-mail](#e-mail))                                                             | Sim (exceto com `NODE_ENV=test`) | `smtp-relay.brevo.com`                                 |
| `MAIL_PORT`               | Porta SMTP. `465` usa TLS direto; as demais exigem STARTTLS, exceto em `localhost`.                                    | Não (padrão `587`)               | `587`                                                  |
| `MAIL_USER`               | Usuário SMTP. Preencha junto com `MAIL_PASSWORD`, ou deixe os dois vazios.                                              | Não                              | `apikey`                                               |
| `MAIL_PASSWORD`           | Senha ou chave SMTP do provedor. Nunca faça commit nem compartilhe.                                                     | Não                              | Gerada no painel do provedor                           |
| `MAIL_FROM`               | Remetente dos e-mails. O endereço ou o domínio precisa estar verificado no provedor.                                    | Sim (exceto com `NODE_ENV=test`) | `HairTech <nao-responda@hairtech.com.br>`              |
| `FRONTEND_URL`            | Endereço do front-end, usado nos links dos e-mails (`/definir-senha` e `/redefinir-senha`). Precisa ser http(s).      | Sim (exceto com `NODE_ENV=test`) | `https://app.hairtech.com.br`                          |
| `ADMIN_NAME`              | Nome do administrador criado pelo seed                                                                                   | Não (padrão `Administrador`)     | `Ana Souza`                                            |
| `ADMIN_EMAIL`             | E-mail do administrador criado pelo seed                                                                                 | Sim, para o seed                 | `admin@exemplo.com`                                    |
| `ADMIN_PASSWORD`          | Senha do administrador criado pelo seed. Precisa seguir as [regras de senha](autenticacao.md#regras-de-senha).           | Sim, para o seed                 | `Cabelo@2026`                                          |
| `RECEPTIONIST_EMAIL` e `RECEPTIONIST_PASSWORD` | Login da recepcionista de demonstração do banco de desenvolvimento. A API não lê essas variáveis. | Não | `juliana.ferreira@hairtech.com` |
| `PROFESSIONAL_1_EMAIL`, `PROFESSIONAL_1_PASSWORD`, `PROFESSIONAL_2_EMAIL` e `PROFESSIONAL_2_PASSWORD` | Logins de dois profissionais de demonstração do banco de desenvolvimento. A API não lê essas variáveis. | Não | `camila.rocha@hairtech.com` |
| `OBSERVE_APP_KEY`         | Chave do NestJS Observe (veja [Monitoramento](#monitoramento-nestjs-observe))                                            | Não                              | Gerada por `npx @nestjs/observe link`                  |
| `OBSERVE_APP_SECRET`      | Segredo do NestJS Observe. Nunca faça commit nem compartilhe.                                                            | Não                              | Gerado por `npx @nestjs/observe link`                  |

> As variáveis `ADMIN_*` só são usadas pelo `npm run db:seed`. Depois de criar o administrador, guarde a senha num gerenciador de senhas e apague `ADMIN_PASSWORD` do `.env`.

### E-mail

A API envia por SMTP os links de [primeiro acesso e de recuperação de senha](autenticacao.md#envio-dos-e-mails), com o [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). A configuração fica em `src/mail/mail.config.ts`. Como tudo passa por SMTP, trocar de provedor é só trocar as variáveis `MAIL_*`.

| Ambiente        | Servidor                                                                 | Variáveis                                                                                                   |
| --------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Desenvolvimento | [Mailpit](#execução-com-docker), que captura os e-mails sem entregá-los | `MAIL_HOST=localhost`, `MAIL_PORT=1025`, `MAIL_USER` e `MAIL_PASSWORD` vazios                               |
| Produção        | Brevo (grátis até cerca de 300 e-mails/dia, não exige domínio próprio)   | `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`, `MAIL_USER` e `MAIL_PASSWORD` do painel SMTP da Brevo     |
| Produção        | Resend (grátis até cerca de 3.000 e-mails/mês, exige domínio verificado) | `MAIL_HOST=smtp.resend.com`, `MAIL_PORT=465`, `MAIL_USER=resend`, `MAIL_PASSWORD` com a chave da API        |
| Testes          | Caixa em memória, sem conexão                                            | Nenhuma (`NODE_ENV=test`)                                                                                   |

- Cada envio tenta até **3 vezes**, com espera curta entre as tentativas. Os erros definitivos (endereço recusado, por exemplo) não são repetidos.
- As falhas vão para o log com o ID do usuário, nunca com o e-mail ou o token, e ficam registradas na auditoria.
- Os limites dos planos gratuitos mudam com frequência; confira no site do provedor.

### Monitoramento (NestJS Observe)

A API envia traces, erros, consultas ao banco e métricas de execução para o [NestJS Observe](https://observe.nestjs.com). A configuração fica em `src/config/observe.ts`.

- Para ativar, rode `npx @nestjs/observe link` na pasta do projeto. O comando abre a aprovação no navegador e grava `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` no `.env`.
- Sem as chaves, a API funciona normalmente e não envia nada; só registra um aviso no log ao iniciar.
- Com `NODE_ENV=test` (testes automatizados e CI), o monitoramento fica desligado.
- Os dados aparecem no painel em `https://observe.nestjs.com/dashboard`, com o serviço `hairtech-api`.
- Os valores das consultas SQL são removidos antes do envio, e o corpo das requisições não é enviado.
- Os transportes de e-mail ficam fora da instrumentação (`skipInstrumentation`): o proxy do Observe quebra os campos privados deles e nenhum e-mail saía. O envio continua aparecendo nos traces, no span `Mailer#send`.

## Execução com Docker

O `docker-compose.yml` é só para desenvolvimento: sobe o **PostgreSQL 16** e o **Mailpit**, que captura os e-mails enviados. A API roda localmente com Node.js. Em produção, a API roda em container, com o `docker-compose.prod.yml` (veja [Deploy em produção](deploy.md)).

```bash
docker compose up -d     # sobe o banco e o Mailpit em segundo plano
docker compose ps        # confere se estão rodando
docker compose down      # para os containers (os dados do banco ficam no volume pgdata)
```

- O banco escuta só em `127.0.0.1:5432`, então não fica acessível pela rede.
- O container recebe apenas `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`, lidos do `.env`.
- O Mailpit recebe os e-mails em `localhost:1025` (SMTP) e mostra a caixa de entrada em `http://localhost:8025`. Nada chega a caixas reais. As duas portas escutam só em `127.0.0.1`.
