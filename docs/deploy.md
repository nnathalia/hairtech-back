# Deploy em produção

Como a API é publicada no servidor com Docker e como atualizá-la.

← [Voltar ao README](../README.md)

## Como funciona

O deploy é manual e roda no próprio servidor, a partir de um `git clone` do repositório:

1. `git pull` traz o código novo.
2. `docker build` gera a imagem da API a partir do [`Dockerfile`](../Dockerfile), com o hash do commit como tag.
3. `docker compose -f docker-compose.prod.yml up` sobe a versão nova. O serviço `migrate` aplica as migrações pendentes, e a API só sobe se ele terminar sem erro.
4. O `--wait` espera o healthcheck da API (`GET /health`) passar. Se a API não ficar saudável, o comando falha.

Não há registry nem GitHub Actions envolvidos: a imagem é gerada e usada no servidor.

| Serviço    | O que faz                                                                    | Reinicia sozinho |
| ---------- | ---------------------------------------------------------------------------- | ---------------- |
| `postgres` | PostgreSQL 16. Sem porta publicada: só a API e o `migrate` acessam o banco. | Sim              |
| `migrate`  | Aplica as migrações (`dist/db/migrate.js`) e termina                         | Não              |
| `api`      | A API, ouvindo em `127.0.0.1:3001` no servidor (porta 3000 dentro do container) | Sim              |

- Os dados do banco ficam no volume `pgdata` e não se perdem entre os deploys.
- O compose fixa `NODE_ENV=production` e `PORT=3000` dentro do container, qualquer que seja o valor no `.env`. Com `development`, a API devolveria os tokens de senha nas respostas.
- Os logs de cada container têm limite de 30 MB (3 arquivos de 10 MB), para não encher o disco.

### Portas

A `3000` do `docker-compose.prod.yml` é a porta de dentro do container e não ocupa a porta 3000 do servidor. No servidor, a API fica em `127.0.0.1:3001` (ou na porta definida em `API_PORT`). Assim, a porta 3000 do servidor fica livre para o front-end.

## Preparando o servidor

Faça isso uma vez, antes do primeiro deploy.

1. Instale o [Docker Engine](https://docs.docker.com/engine/install/) com o plugin do Compose e confira com `docker compose version`. O usuário que faz o deploy precisa estar no grupo `docker` (`sudo usermod -aG docker SEU_USUARIO` e entre de novo no SSH).
2. Clone o repositório na pasta da aplicação:

   ```bash
   sudo mkdir -p /opt/hairtech
   sudo chown -R SEU_USUARIO:SEU_USUARIO /opt/hairtech
   git clone https://github.com/nnathalia/hairtech-back.git /opt/hairtech/hairtech-back
   ```

   > Use sempre `-f docker-compose.prod.yml` nos comandos. Sem isso, o `docker compose` lê o `docker-compose.yml` de desenvolvimento e sobe o PostgreSQL de dev e o Mailpit no servidor.

3. Crie o arquivo `.env` em `/opt/hairtech/hairtech-back/.env` a partir do [`.env.production.example`](../.env.production.example) (veja abaixo) e proteja-o: `chmod 600 /opt/hairtech/hairtech-back/.env`. O `.env` não é versionado, então o `git pull` nunca o altera.

### O `.env` do servidor

O arquivo se chama **`.env`** e fica na mesma pasta do `docker-compose.prod.yml`, em `/opt/hairtech/hairtech-back/.env`.

Use como modelo o [`.env.production.example`](../.env.production.example), e não o `.env.example`, que traz os valores de desenvolvimento (Mailpit, `localhost`, logins de demonstração). Copie o conteúdo para `/opt/hairtech/hairtech-back/.env` e preencha. As diferenças em relação ao `.env` de desenvolvimento estão abaixo (lista completa em [variáveis de ambiente](configuracao.md#variáveis-de-ambiente)):

| Variável                                            | Em produção                                                                                                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Valores novos, com uma senha forte. Valem só na primeira vez que o banco é criado: depois, trocar aqui não muda o usuário que já existe no volume.             |
| `DATABASE_URL`                                      | O host é **`postgres`** (o nome do serviço), não `localhost`: `postgresql://USUARIO:SENHA@postgres:5432/BANCO`. Caracteres especiais na senha precisam ser codificados (`@` vira `%40`, por exemplo). |
| `JWT_SECRET`                                        | Um segredo novo, diferente do de desenvolvimento                                                                                                              |
| `MAIL_*`                                            | As credenciais SMTP da Brevo (veja [E-mail](configuracao.md#e-mail))                                                                                          |
| `FRONTEND_URL` e `CORS_ORIGIN`                      | O endereço do front-end exatamente como aparece no navegador (com `https://` quando houver domínio). Sem isso, o navegador bloqueia as chamadas por CORS.     |
| `TRUST_PROXY`                                       | `1` se houver um proxy reverso (Nginx, Caddy) na frente da API, que é o recomendado                                                                          |
| `NODE_ENV`                                          | `production`. Confira antes de cada deploy: nenhuma etapa automática verifica esse valor.                                                                     |
| `PORT`                                              | Ignorado: dentro do container a API usa sempre a `3000`. A porta do servidor é a `API_PORT`.                                                                  |
| `API_PORT`                                          | Porta do servidor onde a API fica exposta, em `127.0.0.1`. Opcional (padrão `3001`). Não use a porta do front-end.                                            |
| `UV_THREADPOOL_SIZE`                                | Deixe vazio: a API usa 16 threads (veja [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha)). Só preencha para mudar esse número, por exemplo `8` num servidor com 1 ou 2 núcleos. |
| `DOCS_ENABLED`                                      | Opcional. `true` liga a [documentação da API](#documentação-da-api) em `/docs`, com login de administrador. Vazio ou `false`, ela fica desligada.          |
| `RECEPTIONIST_*`, `PROFESSIONAL_*`                  | Não use: são logins de demonstração do banco de desenvolvimento                                                                                                |

Valores com `$`, `#` ou espaços devem ficar entre aspas simples (`ADMIN_PASSWORD='Cabelo#2026'`). Sem elas, o Docker Compose interpreta esses caracteres e o valor lido fica diferente do digitado.

## Fazendo o deploy

Os comandos rodam no servidor, na pasta da aplicação. Use os mesmos no primeiro deploy e nas atualizações:

```bash
cd /opt/hairtech/hairtech-back
git pull

TAG=$(git rev-parse --short HEAD)
docker build -t hairtech-back:$TAG -t hairtech-back:latest .

IMAGE_TAG=$TAG docker compose -f docker-compose.prod.yml up -d --pull never --remove-orphans --wait api
```

- `--pull never` faz o Compose usar a imagem gerada no servidor, sem tentar baixá-la de um registry.
- Cada versão fica guardada no servidor com o hash do commit, o que permite [voltar para uma versão anterior](#operação). Para liberar espaço, apague as imagens antigas com `docker image prune`.
- Se o comando falhar, veja o motivo com `docker compose -f docker-compose.prod.yml logs --tail 100 migrate api`.

Confira se a API respondeu: `curl http://127.0.0.1:3001/health`. Em `docker compose -f docker-compose.prod.yml ps`, o `postgres` e a `api` devem aparecer como `healthy`, e o `migrate` como `Exited (0)`.

### Administrador inicial

Depois do primeiro deploy, crie o administrador inicial, uma vez só:

1. Preencha os dados no `.env` do servidor. A senha segue as [regras de senha](autenticacao.md#regras-de-senha) e fica entre aspas simples:

   ```env
   ADMIN_NAME=Ana Souza
   ADMIN_EMAIL=ana.souza@exemplo.com
   ADMIN_PASSWORD='Cabelo@2026'
   ```

2. Rode o seed:

   ```bash
   cd /opt/hairtech/hairtech-back
   docker compose -f docker-compose.prod.yml run --rm --no-deps api node dist/db/seed.js
   ```

   A saída esperada é `Administrador ana.souza@exemplo.com criado.`. Se a senha não seguir as regras, nada é criado e o comando diz o que falta. Rodar de novo é seguro: com o e-mail já cadastrado, ele só avisa que o administrador já existe e não muda a senha.

3. Guarde a senha num gerenciador de senhas e apague a linha `ADMIN_PASSWORD` do `.env`.
4. Recrie a API. O container guarda uma cópia das variáveis de quando foi criado, e a senha só sai dele quando ele é recriado:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --force-recreate api
   ```

Os demais usuários (recepcionistas e profissionais) são cadastrados pelo administrador na aplicação. Cada um recebe por e-mail o link de primeiro acesso para definir a própria senha.

## Acesso externo e HTTPS

A API escuta só em `127.0.0.1` no servidor e não fica acessível direto pela internet: o navegador não alcança `http://SEU_SERVIDOR:3001`. Para publicá-la, use um proxy reverso com HTTPS (Nginx com Let's Encrypt, ou Caddy) apontando para `http://127.0.0.1:3001` (ou a porta definida em `API_PORT`), use esse endereço público no front-end e defina `TRUST_PROXY=1` no `.env`, para o [bloqueio de login](autenticacao.md#bloqueio-de-login) usar o IP real do cliente. Sem HTTPS, os tokens de login e as senhas trafegam sem criptografia.

<!-- PENDENTE: configuração do proxy reverso e do domínio da API -->

### Documentação da API

Em produção, a documentação interativa (Scalar) fica em **`/docs`** no endereço público da API (por exemplo, `https://api.seudominio.com.br/docs`), e o JSON do OpenAPI em `/docs/json`. Ela vem desligada: as rotas respondem `404` até `DOCS_ENABLED=true` ser definido no `.env`.

Ligada, ela pede login: quem abre `/docs` sem sessão vai para **`/docs/login`**, uma página com o mesmo visual da documentação (temas claro e escuro). Só **administradores** entram, com o e-mail e a senha que usam no sistema.

- O login é o mesmo de `POST /auth/login`: vale o [bloqueio por tentativas](autenticacao.md#bloqueio-de-login), o limite de 5 tentativas por minuto do mesmo IP e o registro na [auditoria](endpoints.md#auditoria). Recepcionistas e profissionais recebem `403` ("A documentação da API é só para administradores"), e a sessão aberta pela tentativa é encerrada na hora.
- A sessão fica num cookie `HttpOnly`, `SameSite=Strict` e `Secure`, que só vale nas rotas de `/docs` e dura o mesmo que um login comum (`JWT_EXPIRES_IN`). Logout no sistema, troca de senha ou inativação do usuário encerram a sessão da documentação também. Para sair antes, envie `POST /docs/logout`.
- Publique a documentação só com [HTTPS](#acesso-externo-e-https): o cookie `Secure` não é enviado em `http`, e o login não funciona sem ele.
- Para testar uma rota pela página, faça o login em `POST /auth/login` e use o token no botão de autenticação do Scalar, como no front-end. A sessão da documentação não é enviada para as rotas da API.
- Nas rotas de `/docs`, a API desliga o cabeçalho `Content-Security-Policy`, porque a página do Scalar carrega scripts externos. As demais rotas continuam com ele.

Para importar no Postman ou no Insomnia, use `/docs/json` com o token de um administrador (`POST /auth/login`) em **Bearer Token**.

As variáveis `DOCS_USER` e `DOCS_PASSWORD`, de uma versão anterior, não são mais lidas: se ainda estiverem no `.env`, a API sobe normalmente e só avisa no log. Apague as duas.

## Operação

Os comandos abaixo rodam na pasta da aplicação (`cd /opt/hairtech/hairtech-back`).

| Tarefa                         | Comando                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| Ver o status dos containers    | `docker compose -f docker-compose.prod.yml ps`                                            |
| Ver os logs da API             | `docker compose -f docker-compose.prod.yml logs -f --tail 100 api`                        |
| Ver os logs das migrações      | `docker compose -f docker-compose.prod.yml logs migrate`                                  |
| Reiniciar a API                | `docker compose -f docker-compose.prod.yml restart api`                                   |
| Aplicar mudanças no `.env`     | `docker compose -f docker-compose.prod.yml up -d --force-recreate api`                    |
| Ver as versões disponíveis     | `docker image ls hairtech-back`                                                           |
| Voltar para uma versão anterior | `IMAGE_TAG=<hash do commit> docker compose -f docker-compose.prod.yml up -d --pull never api` |
| Backup do banco                | `docker compose -f docker-compose.prod.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > backup-$(date +%F).dump` |

- **Voltar uma versão** não desfaz migrações. Se a versão nova mudou o banco, confira se a anterior ainda funciona com ele antes de voltar.
- **Backup:** o comando acima gera um arquivo no servidor. Guarde as cópias fora dele, porque um backup que fica só no servidor se perde junto com o servidor.

<!-- PENDENTE: rotina automática de backup do banco -->
