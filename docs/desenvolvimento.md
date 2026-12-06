# Desenvolvimento

Testes, integração contínua e estrutura de pastas.

← [Voltar ao README](../README.md)

## Testes

```bash
npm test              # testes unitários
npm run test:e2e      # testes end-to-end
npm run test:cov      # testes unitários com cobertura
```

- Os **testes unitários** (`src/**/*.spec.ts`) cobrem as regras de senha (maiúscula, minúscula e número, sem exigir caractere especial), a detecção de emojis, o campo `firstAccessPending` das respostas de usuário (`true` enquanto a senha não foi definida, `false` depois), a listagem paginada de usuários (página e total em `meta`, perfil profissional carregado só para os profissionais da página e página vazia depois da última), a edição de usuários (campos, permissões, e-mail duplicado separado de outras duplicidades, encerramento de sessões na inativação, senha nunca alterada pelo administrador e bloqueio da inativação de profissional com agendamentos futuros, com o corpo do `409` trazendo a contagem na mensagem, no singular ou no plural, e a relação dos agendamentos em `appointments` com horários em HH:MM, sem consultar agendamentos de quem não é profissional ou já está inativo, e a troca de perfil: entre `ADMIN` e `RECEPTIONIST`, para `PROFESSIONAL` criando o perfil profissional na mesma transação (com especialidades e dias obrigatórios, `400` sem eles) ou reaproveitando o perfil antigo, de `PROFESSIONAL` para outro perfil com `409` havendo agendamentos futuros (com a relação em `appointments`) e mantendo o perfil profissional, `400` ao trocar o próprio perfil e ao enviar `professional` com perfil final não profissional, perfil atual enviado sem mudar nada, sessões encerradas e perfil anterior e novo na auditoria), a validação do body de edição (sem o campo de senha, com o perfil validado como no cadastro e os dados do profissional junto com o novo perfil), a mensagem de exclusão bloqueada (registros vinculados de cada tipo, com até 5 nomes), as rotas de `/auth` (caminho, método e se cada uma é pública, para nenhum decorator parar na rota errada), o guard de JWT (logout por dispositivo, sessões encerradas, tokens sem identificador e usuários inativos), a normalização e validação de telefones brasileiros e a validação dos dados de clientes (campos, datas de nascimento, paginação e ordenação por `name` ou `lastVisit`, com outro valor recusado), o login (validade do token com e sem "manter conectado", identificador por dispositivo e mensagens de erro, e o bloqueio por e-mail: `429` sem conferir a senha, igual para e-mails não cadastrados, senha errada e e-mail inexistente contando como falha, `401` na falha que bloqueia, contagem zerada no login com sucesso e na redefinição de senha, e minutos restantes arredondados para cima), o intervalo por e-mail da recuperação de senha (link gerado sem pedido nos últimos 5 minutos, pedido antes disso ignorado sem gerar token, com a mesma resposta e registro na auditoria, e e-mails não cadastrados ou inativos sem consulta ao intervalo), a troca da própria senha (nova senha salva, outras sessões encerradas e tokens pendentes invalidados, sessão atual mantida com um token novo que expira junto com o antigo, `400` para senha atual incorreta e para nova senha igual à atual, e nenhuma senha na auditoria), o primeiro acesso e a redefinição pelo link (token consumido, senha salva e auditoria gravados numa transação só, nada salvo com token inválido e bloqueio de login liberado), a auditoria das senhas na mesma transação da troca (uma falha na auditoria desfaz a troca), a confirmação de senha (validador reutilizável `@MatchesField` em `src/common/validators/`: valor igual ao outro campo aceito; valor diferente, com outra caixa, com espaços a mais, de outro tipo ou sem o outro campo recusado com `"As senhas não conferem"`; valor ausente, nulo ou vazio deixado para a regra de obrigatório, com uma mensagem só; e mensagem personalizável) e os bodies de primeiro acesso, redefinição e troca de senha (`confirmPassword` e `confirmNewPassword` obrigatórios, com `"As senhas não conferem"` quando diferem, confirmação da troca comparada com a nova senha e não com a atual, `confirmPassword` não aceito no lugar de `confirmNewPassword` e regras de senha valendo mesmo com os dois campos iguais), a validação das variáveis de ambiente, a configuração do monitoramento (chaves lidas do ambiente e desligado nos testes), a validação das categorias (nomes aceitos e recusados, descrição e paginação compartilhada) e as especialidades (validação dos campos e da busca, nome duplicado sem diferenciar maiúsculas e acentos, especialidade não encontrada, edição só dos campos enviados e bloqueio da exclusão quando está em uso, dizendo quais serviços e profissionais a usam) o perfil dos profissionais (especialidades e dias de atendimento obrigatórios só no perfil Profissional, sem pedir turno, listas sem repetição, dias da semana por código, especialidade inexistente, um dia de jornada por dia de atendimento ligado ao turno padrão e seguindo ele, `409` ao cadastrar ou adicionar dias sem turno padrão configurado, dias que continuam mantidos na edição sem consultar o turno, só os dias retirados apagados, bloqueio com 409 quando um dia retirado deixaria agendamentos futuros de fora, com todos eles em `appointments`, criação do perfil para profissionais antigos e jornada agrupada por usuário com os nomes dos dias em português, com as faixas próprias valendo no lugar das faixas do turno padrão), a listagem de profissionais para agendar (`id` do perfil profissional com o nome do usuário, filtro por ativos, pelo perfil atual (ex-profissionais fora, mesmo sem filtros) e pela especialidade exigida pelo serviço, `400` para serviço inexistente e nenhuma consulta extra quando ninguém é encontrado) e as faixas de horário do profissional (várias por dia, salvas em ordem, uma podendo começar quando a anterior termina, lista vazia voltando ao turno padrão (`409` se ele não estiver configurado), `400` para faixas sobrepostas, fim antes do início e dia não autorizado pelo administrador, `409` quando agendamentos futuros ficariam de fora, listados em `appointments`, e `404` sem perfil profissional) e o turno padrão (configuração única com uma ou mais faixas, criado na primeira configuração como pai das faixas, devolvidas em ordem e em HH:MM, lista vazia enquanto não foi configurado, todas as faixas substituídas com a tabela travada para edições simultâneas, de 1 a 10 faixas, uma podendo começar quando a anterior termina, `400` para faixas sobrepostas, fim antes do início e horário inválido, e `409` quando as novas faixas deixariam agendamentos futuros de fora, todos listados em `appointments` com o profissional de cada um) e os dias da semana na numeração ISO 8601 (1 = segunda ... 7 = domingo) e os serviços (nome, categoria, especialidade, duração de 1 a 1440 minutos, preço com até 2 casas decimais, filtros da listagem, categoria ou especialidade inexistente, nome duplicado, edição só dos campos enviados sem consultas desnecessárias e bloqueio da exclusão quando está em uso, dizendo quantos agendamentos o usam) e os agendamentos (fluxo de status com os estados finais, Em andamento só a partir de Confirmado, Não compareceu a partir de Confirmado ou de Em andamento e só depois do horário de início, profissionais limitados a Em andamento, Concluído e Não compareceu, status anterior acrescentado à auditoria da mudança manual, início automático dos confirmados no horário (evento sem usuário, auditoria marcada como automática e com o status anterior, nenhuma mudança quando não há agendamento vencido, eventos só depois de todas as auditorias gravadas, falha numa auditoria desfazendo o lote inteiro sem disparar eventos, falha do job só registrada no log) e início manual só no dia do agendamento (antes do horário, pela equipe ou pelo próprio profissional, `400` em outro dia e só a partir de Confirmado), quais status ocupam a agenda, validação dos campos e filtros, edição sem troca de cliente (`customerId` recusado com `400`, mesmo com o cliente atual), data e horário no formato certo, dia da semana, atendimento inteiro dentro de uma faixa de horário do dia, testado na função que faz a conta: pode começar e terminar no limite, não pode passar da meia-noite nem atravessar o intervalo entre duas faixas e data e hora atuais no fuso do salão) e os horários disponíveis (de 30 em 30 minutos a partir do início de cada faixa, contando também faixas que não começam em hora cheia, só os que cabem inteiros na faixa, sem os horários ocupados nem os que já passaram, faixas do turno padrão (com o intervalo do almoço) quando o dia não tem faixas próprias, lista vazia em dia sem atendimento, regras do serviço e do profissional, ex-profissional recusado pelo perfil atual, `professionalId` obrigatório e a rota só para administradores e recepcionistas, com o profissional recebendo `403` no guard de perfis) e o histórico do cliente (só atendimentos concluídos, horário de término, paginação e `404` para cliente que o usuário não vê) e as visitas dos clientes (data de cadastro, quantidade de visitas e última visita na listagem, no perfil e depois da edição, contando só atendimentos concluídos, cliente sem visitas com `0` e `null`, e ordenação pela última visita da mais recente para a mais antiga, com quem não tem visitas no fim), verificadas no SQL que o Drizzle gera e as notificações (texto e tipo de cada evento de agendamento, avisos à equipe quando o profissional conclui ou marca falta e nada quando a mudança é da equipe ou do sistema, criação para todos os administradores e recepcionistas ativos, falha numa parte sem prejudicar a outra, transferência entre profissionais, eventos que não notificam, quem fez a mudança não é notificado, ex-profissional não notificado, texto cortado no tamanho da coluna, falha registrada no log sem dados de clientes e sem afetar o agendamento, e filtros da listagem) e a auditoria (registro afetado em `target` com id e nome, descrição em frases que citam o registro pelo nome entre aspas, sem o id (cadastro, edição com os campos unidos por vírgula e "e", exclusão, status, frase própria da rota), e só os nomes dos campos alterados, sem valores, senhas nem tokens, só UUIDs aceitos como id do registro e nome cortado no tamanho da coluna, filtro por `targetId` e `target` `null` nas ações sem registro, campos desconhecidos ignorados, status em português, texto cortado, nome, e-mail e perfil guardados no momento da ação no mesmo `INSERT`, registro sem usuário (perfil `null`), filtro por perfil e perfil na resposta da listagem, perfil inválido recusado, falha registrada no log sem a descrição e repassada para desfazer a operação, rota marcada e auditoria na mesma transação, requisição com erro quando a auditoria falha, sem disparar o que espera o commit, descrição com defeito trocada pelo nome da ação com o id da rota em `target` sem desfazer a alteração, rotas com `204` registradas pelo id da rota em `target`, detalhes acrescentados pela rota (como o perfil anterior e o novo) no fim da descrição, só rotas marcadas e só pedidos com sucesso, e cada acesso registrado: login, login com falha, usuário inativo e logout) e o contexto de transação (`src/db/transaction.ts`: consultas no pool fora de transação e na transação aberta dentro dela, uma transação só mesmo quando aninhada, `db.transaction` dos services virando savepoint, ações pós-commit só depois do commit e descartadas no rollback, falha numa ação pós-commit sem afetar o resultado e trabalho fora da transação indo para o pool).
- Os testes do **faturamento** (`src/billing/`) cobrem o cálculo do período (mês inteiro, período anterior para a comparação, semanas de 7 dias e limite de 366 dias), a formatação em português (moeda, porcentagens, variações e período), a geração do PDF (uma página, tabela que continua em outras páginas e período sem atendimentos), o relatório com os mesmos números da consulta mais quem emitiu e quando, o registro na auditoria e o acesso só de administradores.
- Os testes do **e-mail** (`src/mail/`, `src/user/`, `src/auth/` e `src/config/`) cobrem o conteúdo dos e-mails (assunto, saudação pelo primeiro nome, e-mail de login no primeiro acesso, link com o token na página certa do front-end, validade de 24 horas ou 30 minutos e nome escapado, sem virar HTML), o envio do link de primeiro acesso e do link de recuperação, as falhas de envio em segundo plano (registradas na auditoria; no primeiro acesso, os administradores são notificados; uma falha na auditoria também não escapa), o reenvio do link de primeiro acesso (token novo invalidando o anterior, `404` para usuário inexistente, `409` para usuário inativo e para quem já definiu a senha, e `503` quando o e-mail não sai), a recuperação de senha enviando o e-mail só quando gera um link, a notificação de falha para os administradores, as variáveis `MAIL_*` e `FRONTEND_URL` (obrigatórias fora dos testes, porta padrão `587`, usuário e senha juntos e endereço http(s) sem a barra final) e os transportes de e-mail fora da instrumentação do Observe.
- Os testes das **operações de senha** (`src/auth/password/password-hasher.spec.ts`, `src/auth/auth.service.spec.ts` e `src/threadpool.spec.ts`) cobrem o hash com o custo do projeto e a conferência da senha, a aceitação dos hashes `$2a$` gravados antes da troca do `bcryptjs` pelo `bcrypt` nativo, o limite global (`429` na hora com 32 operações em andamento, vaga liberada quando uma termina ou falha), o login com o limite cheio (`429` sem contar falha para o bloqueio por e-mail) e o tamanho do pool de threads (16 por padrão, valor do ambiente mantido).
- Os testes da **documentação da API** (`src/api-docs/` e `src/config/env.validation.spec.ts`) cobrem quando o `/docs` existe (sempre em desenvolvimento; fora dele, só com `DOCS_ENABLED=true`, e o login e o logout respondem `404` com ela desligada), quem entra (só sessão válida de administrador, pelo cookie da página de login ou por token Bearer no `/docs/json`; sem login, com sessão encerrada ou com outro perfil, a página vai para `/docs/login` e o JSON responde `401`; login, logout e logos abertos), o login (feito pelo `AuthService.login`, sem "manter conectado", cookie `HttpOnly`, `SameSite=Strict`, `Secure` fora do desenvolvimento e só em `/docs`, `403` para outros perfis com a sessão recém-aberta encerrada, e os erros do login repassados), a página de login indo direto para a documentação quando já há sessão, o logout (sessão encerrada e cookie apagado) e a validação das variáveis (`DOCS_ENABLED` só `true`, `false` ou vazio, e `DOCS_USER` e `DOCS_PASSWORD` antigos só com aviso no log, sem impedir a API de subir).
- Os testes das **mensagens de erro** (`src/common/pipes/app-validation.pipe.spec.ts`) cobrem a validação global: mensagens de campos aninhados sem o caminho do campo na frente (ex.: `"Selecione ao menos uma especialidade"`, e não `"professional.Selecione..."`), mensagem repetida por vários itens de uma lista mostrada uma vez, corpo que não é objeto respondido em português, e `whitelist` e `transform` mantidos.
- Os **testes e2e** (`test/*.e2e-spec.ts`) cobrem o `GET /health`, a garantia de que erros de banco não expõem dados nos logs e as respostas de erro sem nada em inglês ou técnico: `500` genérico em português (erro de banco ou erro inesperado, com o detalhe só no log), rota inexistente sem a rota na mensagem, JSON malformado sem a mensagem do parser e as mensagens da própria API mantidas.
- Os testes e2e usam um banco simulado, então não precisam do PostgreSQL rodando.

### Testes de carga

Os testes de carga (`test/load/`) usam o [k6](https://grafana.com/docs/k6/latest/), rodado pela imagem oficial do Docker, sem instalar nada. Eles sobem a API compilada (`dist/`) em modo produção, na porta `3100`, contra um banco separado (`hairtech_loadtest`) no mesmo PostgreSQL do `docker-compose`. O banco de desenvolvimento não é tocado, e o NestJS Observe roda sem chaves, para o tráfego sintético não aparecer nos dados de produção. O resultado da última rodada está em [relatorio-teste-de-carga.md](relatorio-teste-de-carga.md).

```bash
docker compose up -d                 # PostgreSQL e Mailpit
# crie o banco uma vez: docker exec api-postgres psql -U <usuário> -d <banco> -c "create database hairtech_loadtest"
npm run build
npm run load:db                      # migrações e administrador no banco de carga
npm run load:api -- development      # API de carga em desenvolvimento (outro terminal), só para o seed
npm run load:seed                    # massa de dados pela API e test/load/data.json
npm run load:api                     # reinicie a API de carga em produção (outro terminal)
npm run load:test -- smoke           # e depois: load, stress, login, login-mix ou login-burst
```

Os scripts de carga aceitam variáveis opcionais, só para eles (a API não as lê): `LOAD_PORT` (padrão `3100`), `LOAD_DB` (padrão `hairtech_loadtest`), `LOAD_PASSWORD`, `SEED_CUSTOMERS` (padrão `2000`), `SEED_DAYS` (padrão `45`), `BASE_URL` (endereço da API visto de dentro do container do k6) e `LOGIN_RATE` (cenário `login-mix`).

| Cenário  | O que faz                                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `smoke`  | 2 usuários por 30 s. Confere que os cenários e os dados funcionam                                                                                         |
| `load`   | Uso normal, com pausas de 1 a 3 s entre as ações: 20 e depois 50 usuários simultâneos (80% recepção e administração, 20% profissionais), por 8,5 minutos |
| `stress` | As mesmas ações, sem pausa, em degraus de 10 a 200 usuários, para achar o ponto de saturação                                                              |
| `login`  | Só `POST /auth/login`, de 1 a 20 logins por segundo, para medir o custo do bcrypt. `429` do [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha) conta como resposta válida |
| `login-burst` | RF01-NF05: 20 usuários fazendo login ao mesmo tempo, 5 vezes cada (100 logins), com a meta de p95 abaixo de 3 s                                     |
| `login-mix` | Uso normal com 20 usuários enquanto chegam logins em taxa fixa (`LOGIN_RATE`, padrão 2 por segundo; `0` roda só o uso normal), para medir o quanto os logins atrasam as outras rotas |

- O **seed de carga** (`scripts/load/seed.mjs`) cria, pela própria API: turno padrão 08:00–18:00, 3 especialidades, 2 categorias, 6 serviços, 8 profissionais (todos os dias da semana), 4 recepcionistas, 2.000 clientes e 3.600 agendamentos nos próximos 45 dias. Os usuários de carga usam e-mails `*.carga@exemplo.com` e a senha de `LOAD_PASSWORD` (padrão `CargaTeste2026`), só desse banco descartável.
- Para o limite por IP não travar o teste, a API de carga roda com `TRUST_PROXY=1` e cada iteração do k6 manda um IP próprio em `X-Forwarded-For`, como se fosse um cliente diferente. Não use isso fora do teste: sem um proxy de verdade na frente, `TRUST_PROXY` deixa qualquer cliente escolher o próprio IP.
- As ações dos usuários virtuais imitam as telas: agenda do dia, horários livres, busca de clientes, profissionais do serviço, contador de notificações, usuário logado e criação de agendamentos (que pode responder `409` quando dois usuários virtuais disputam o mesmo horário, o que conta como resposta válida).
- `test/load/data.json` e `test/load/results/` são gerados a cada rodada e ficam fora do Git.

Para conferir a qualidade do código, rode também:

```bash
npm run lint
npm run format:check
npm run build
```

## Integração contínua

Todo pull request para a `main` passa pelo workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (GitHub Actions). O merge só é liberado quando o check `ci` passa.

Para economizar minutos do GitHub Actions, o CI é um job só e cada verificação roda **apenas sobre o que o PR mudou** (regras em [`scripts/ci/changes.mjs`](../scripts/ci/changes.mjs)):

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
- **API ou configuração sem documentação:** se o PR mexe em controllers, DTOs, módulos ou no `.env.example` e não atualiza a documentação (`README.md` ou algum arquivo em `docs/`), o CI falha.
- **Variável sem documentação:** toda variável do `.env.example` precisa aparecer na seção [variáveis de ambiente](configuracao.md#variáveis-de-ambiente).
- **Schema sem migração:** se o schema mudou e a pasta `drizzle/` não tem a migração correspondente, rode `npm run db:generate` e faça commit dos arquivos gerados.
- Marcadores `<!-- PENDENTE -->` no README ou em `docs/` geram só um aviso.

**Labels do PR**

| Label       | Efeito                                                                                                                                         |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `full-ci`   | Roda todas as verificações, inclusive todos os testes e o banco. Use em mudanças grandes, ou quando um service usado por outros módulos mudar. |
| `skip-docs` | Libera a regra da documentação em PRs que não mudam a API (por exemplo, refatorações)                                                          |

**Outros comportamentos**

- PRs em rascunho não rodam o CI. Ele começa quando o PR é marcado como pronto para revisão.
- Um push novo no PR cancela a execução anterior.
- O job tem limite de 10 minutos.
- O resumo de cada execução mostra o que foi verificado.

**Deploy**

O CI não faz deploy. A API é atualizada à mão no servidor, depois do merge na `main`. Veja [Deploy em produção](deploy.md).

**Rodando localmente**

`npm run ci` faz as mesmas verificações, exceto e2e e banco, comparando com a `origin/main` e incluindo arquivos ainda não commitados. Para ver só o plano, rode `node scripts/ci/run.mjs plan`.

## Estrutura de pastas

```text
hairtech-back/
├── .github/workflows/ci.yml     # CI dos pull requests (GitHub Actions)
├── docs/                        # Documentação: rotas, autenticação, configuração e desenvolvimento
│   └── assets/                  # Logos (SVG) usados no README e na documentação
├── drizzle/                     # Migrations geradas pelo drizzle-kit
├── src/
│   ├── access-token/            # Tokens de primeiro acesso e recuperação de senha
│   ├── auth/                    # Login, JWT, guards, decorators e regras de senha
│   ├── api-docs/                # Documentação interativa (/docs): Scalar, login de administrador e proteção das rotas
│   │   ├── decorators/          # @Public(), @Roles(), @CurrentUser()
│   │   ├── dto/
│   │   ├── guards/              # JwtAuthGuard e RolesGuard (globais)
│   │   ├── password/            # Regras de senha e custo do bcrypt
│   │   └── types/
│   ├── common/                  # Código compartilhado
│   │   ├── decorators/          # @UuidParam() para parâmetros de rota
│   │   ├── dto/                 # Paginação compartilhada (page, limit e meta)
│   │   ├── filters/             # Filtro que remove dados sensíveis dos logs e traduz os erros do framework
│   │   ├── pipes/               # Bloqueio de emojis e validação global (mensagens sem caminho de campo)
│   │   └── validators/          # Nomes, e-mail, telefone, datas e horários, bytes, emojis e confirmação de campos
│   ├── config/                  # Validação das variáveis de ambiente e configuração do NestJS Observe
│   ├── db/                      # Conexão, schema, seed, migrações em produção (migrate.ts), tratamento de erros do Postgres e transação da requisição (transaction.ts)
│   │   └── schema/              # Tabelas users, access_tokens, revoked_tokens, customers, categories, specialties, services, default_shifts, default_shift_ranges, professionals, professional_specialties, work_schedules, work_time_ranges, appointments, notifications, audit_logs e login_attempts
│   ├── appointment/             # Agendamentos: regras, conflito de horários, horários disponíveis e fluxo de status
│   ├── audit/                   # Auditoria: decorator @Audit, interceptor global (alteração e registro na mesma transação) e consulta
│   ├── billing/                 # Faturamento: consulta, cálculo do período e relatório em PDF (pdfkit)
│   ├── category/                # Categorias de serviços
│   ├── customer/                # Cadastro de clientes
│   ├── default-shift/           # Turno padrão do estabelecimento: faixas de horário seguidas pela jornada (configurações)
│   ├── health/                  # Endpoint de saúde
│   ├── mail/                    # E-mails de primeiro acesso e de recuperação de senha (@nestjs/mail, SMTP) e tratamento das falhas de envio
│   ├── notification/            # Notificações dos usuários, criadas a partir dos eventos de agendamento e das falhas de envio de e-mail
│   ├── professional/            # Perfil dos profissionais: especialidades, jornada, faixas de horário e listagem para agendar
│   ├── service/                 # Serviços do salão (com categoria e especialidade)
│   ├── specialty/               # Especialidades dos profissionais
│   ├── user/                    # Gestão de usuários
│   ├── app.module.ts
│   └── main.ts                  # Bootstrap: pipes, helmet, CORS e documentação
├── scripts/ci/                  # Detecção do que o PR mudou e passos do CI
├── scripts/load/                # Ambiente, seed e execução dos testes de carga
├── test/                        # Testes e2e
│   └── load/                    # Cenários do k6 (smoke, load, stress, login, login-mix e login-burst)
├── docker-compose.yml           # PostgreSQL e Mailpit (e-mails de desenvolvimento)
├── docker-compose.prod.yml      # Produção: PostgreSQL, migrações e API (veja deploy.md)
├── Dockerfile                   # Imagem de produção da API
├── drizzle.config.ts
├── .env.example                 # Modelo do .env de desenvolvimento
└── .env.production.example      # Modelo do .env do servidor de produção (veja deploy.md)
```
