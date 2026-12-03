# Relatório do teste de carga

Resultado dos testes de carga da API HairTech, feitos em 03/12/2026: a primeira rodada encontrou o problema do login, e a segunda mediu a correção ([depois das mudanças](#depois-das-mudanças)). Como rodar os testes de novo: [testes de carga](desenvolvimento.md#testes-de-carga).

← [Voltar ao README](../README.md)

## Resumo

> **Situação atual:** o problema do login foi corrigido. Com o `bcrypt` nativo, o pool de 16 threads e o limite global de operações de senha, 20 logins simultâneos ficam com p95 de **~0,45 s** (antes, 6,6 s), atendendo ao RF01-NF05 (menos de 3 s), e os logins deixaram de atrasar as outras rotas. Os números estão em [depois das mudanças](#depois-das-mudanças). Os itens abaixo descrevem a primeira rodada.

- **No uso normal, a API sobra.** Com 50 usuários simultâneos, cinco a dez vezes o que um salão usa ao mesmo tempo, 95% das respostas saíram em até **44 ms** e nenhuma requisição deu erro.
- **O teto fica em torno de 330 a 430 requisições por segundo**, sem pausas entre as ações. O uso normal com 50 usuários gera cerca de 15 por segundo, então a folga é de mais de 20 vezes. Ao chegar no teto, a API fica mais lenta, mas não quebra: nenhum erro 5xx em quase 200 mil requisições.
- **O gargalo é um núcleo de CPU.** O Node.js executa o código da aplicação em uma thread só. A partir de 10 usuários sem pausa, a API já usa 100% de um núcleo, enquanto a máquina tem 16.
- **O ponto fraco é o login.** Cada login gasta cerca de **220 ms de CPU** com o bcrypt (`bcryptjs`, custo 12), na mesma thread que atende todas as outras rotas. A API aguenta só uns **4 logins por segundo**; acima disso, as requisições entram em fila e passam de 60 s. Mesmo **1 login por segundo** deixa as outras rotas cerca de **3 vezes mais lentas** (p95 de 64 ms para 201 ms).
- **Risco de segurança ligado a isso:** o limite de 5 logins por minuto é por IP. Um ataque vindo de muitos IPs, com poucos logins por segundo, basta para deixar a API lenta para todo mundo.

## Ambiente do teste

| Item        | Valor                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Máquina     | Intel Core 7 240H (16 threads), 16 GB de RAM, Windows 11. **API, banco e k6 rodaram na mesma máquina**                         |
| API         | Build de `dist/` (`node dist/main`), `NODE_ENV=production`, Node.js 26.13, NestJS 12, uma instância                           |
| Código      | Branch `feat/users-professionals-pagination` (commit `7a826a8` mais as mudanças de paginação ainda não commitadas)            |
| Banco       | PostgreSQL 16 do `docker-compose`, banco separado `hairtech_loadtest`; pool do `pg` com o padrão de 10 conexões              |
| Gerador     | k6 2.4.0, pela imagem `grafana/k6` do Docker, acessando a API por `host.docker.internal`                                      |
| Observe     | Ligado, mas sem chaves: a instrumentação roda (o custo dela está nos números) e nada foi enviado                             |
| Rate limit  | Ativo, com `TRUST_PROXY=1` e um IP por iteração em `X-Forwarded-For`, para cada iteração contar como um cliente diferente |

**Massa de dados**, criada pela própria API ([seed de carga](desenvolvimento.md#testes-de-carga)): turno padrão 08:00–18:00, 3 especialidades, 2 categorias, 6 serviços, 8 profissionais atendendo todos os dias, 4 recepcionistas, 1 administrador, 2.000 clientes e 3.600 agendamentos nos próximos 45 dias.

**O que cada usuário virtual faz.** 80% são da recepção ou da administração e repetem as ações das telas, com estes pesos:

| Ação                         | Rota                                                         | Peso |
| ---------------------------- | ------------------------------------------------------------ | ---- |
| Agenda do dia                | `GET /appointments?date=...&limit=50`                        | 30%  |
| Horários livres              | `GET /appointments/available-slots`                          | 20%  |
| Buscar cliente               | `GET /customers?search=...`                                  | 15%  |
| Contador de notificações     | `GET /notifications/unread-count`                            | 15%  |
| Profissionais do serviço     | `GET /professionals?serviceId=...&limit=100`                 | 10%  |
| Usuário logado               | `GET /auth/me`                                               | 5%   |
| Criar agendamento            | `POST /appointments`                                         | 5%   |

Os outros 20% são profissionais: a própria agenda da semana (60%) e o contador de notificações (40%). Os logins são feitos uma vez no início, e cada usuário virtual reaproveita o token, como no front-end. O login foi medido à parte.

## Resultados

Tempos em milissegundos. **p95** é o tempo em que 95% das requisições terminaram.

### 1. Carga: uso normal

Pausa de 1 a 3 s entre as ações, como uma pessoa usando o sistema. 20 usuários por 3 minutos, depois 50 usuários por 3 minutos (8,5 minutos ao todo).

| Indicador            | Resultado                                                                   |
| -------------------- | --------------------------------------------------------------------------- |
| Requisições          | 7.943 (15,4 por segundo)                                                    |
| Tempo de resposta    | mediana 17, p95 **44**, p99 70, máximo 309                                  |
| Erros                | Nenhum. As 0,05% "falhas" do k6 são `409` de dois usuários virtuais disputando o mesmo horário, a resposta correta |
| Limites (thresholds) | Todos aprovados: p95 < 500, p99 < 1000, falhas < 1%, todas as rotas com p95 < 500 |
| CPU da API           | média de 11% de um núcleo                                                   |
| Memória da API       | 159 a 180 MB                                                                |
| CPU do PostgreSQL    | média de 7% de um núcleo                                                    |

| Rota                                 | Média | Mediana | p90 | p95 | Máximo |
| ------------------------------------ | ----- | ------- | --- | --- | ------ |
| `GET /auth/me`                       | 11    | 10      | 17  | 20  | 42     |
| `GET /notifications/unread-count`    | 11    | 10      | 17  | 20  | 78     |
| `GET /customers?search`              | 16    | 16      | 25  | 30  | 104    |
| `GET /appointments?date`             | 18    | 18      | 29  | 33  | 100    |
| `GET /appointments` (profissional)   | 21    | 19      | 32  | 38  | 101    |
| `GET /professionals?serviceId`       | 24    | 22      | 38  | 47  | 116    |
| `GET /appointments/available-slots`  | 26    | 24      | 42  | 49  | 121    |
| `POST /appointments`                 | 45    | 44      | 71  | 81  | 143    |

### 2. Estresse: até onde a API vai

As mesmas ações, **sem pausa**, em degraus de 10, 25, 50, 100 e 200 usuários (8,5 minutos ao todo).

| Indicador         | Resultado                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Requisições       | 196.463 (406 por segundo em média)                                                                 |
| Tempo de resposta | mediana 95, p95 646, máximo 2.575                                                                  |
| Erros             | **Nenhum 5xx e nenhum erro no log da API.** As 1,35% "falhas" são todas `409` de horário disputado |
| CPU da API        | **~100% de um núcleo desde o primeiro degrau (10 usuários)** até o fim                              |
| Memória da API    | subiu de 75 MB para ~530 MB nos degraus mais altos (requisições em fila)                           |
| CPU do PostgreSQL | ~90 a 100% de um núcleo (de 16 disponíveis)                                                       |

Para medir a curva com precisão, cada nível rodou de novo, separado, por 40 s:

| Usuários sem pausa | Requisições por segundo | Mediana | p95   | Máximo |
| ------------------ | ----------------------- | ------- | ----- | ------ |
| 1                  | 98                      | 7       | 24    | 256    |
| 10                 | 328                     | 22      | 70    | 291    |
| 50                 | 347                     | 84      | 344   | 844    |
| 200                | 432                     | 300     | 975   | 2.281  |

De 10 para 200 usuários, a vazão quase não cresce (328 → 432 por segundo), enquanto o p95 cresce 14 vezes. Esse é o comportamento de quem já está no limite: as requisições a mais só esperam na fila.

As rotas que mais sentem a saturação são as que fazem mais trabalho por requisição:

| Rota (com 200 usuários)              | p95   |
| ------------------------------------ | ----- |
| `GET /appointments/available-slots`  | 956   |
| `GET /professionals?serviceId`       | 689   |
| `GET /appointments` (profissional)   | 428   |
| `POST /appointments`                 | 332   |
| Demais rotas                         | ~285  |

### 3. Login

**Um login de cada vez** (20 seguidos): mediana de **216 ms**, máximo de 277 ms. Esse tempo é quase todo a comparação da senha com o bcrypt, que usa CPU.

**Logins em taxa crescente** (de 2 a 20 por segundo, cada um de um IP diferente):

| Indicador             | Resultado                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------- |
| Logins concluídos     | 794 de 1.343 (59%)                                                                            |
| Logins sem resposta   | 549 (41%) passaram dos 60 s de espera do k6                                                   |
| Logins nem iniciados  | 1.540: o k6 não tinha como mandar mais, porque os anteriores não terminavam                 |
| Tempo de resposta     | mediana **42,6 s**, p95 60 s                                                                  |
| CPU                   | API em 100% de um núcleo a partir do degrau de 5 logins por segundo; PostgreSQL parado (~1%) |

A conta bate com o tempo de um login: 220 ms de CPU por login dá, no máximo, uns 4,5 logins por segundo em um núcleo. Acima disso a fila só cresce.

### 4. Logins atrasando as outras rotas

20 usuários em uso normal, com pausas, por 2 minutos. No minuto do meio chegam logins em taxa fixa. A tabela mostra o tempo **das outras rotas** (sem contar os logins):

| Logins por segundo | Mediana | p95     | Máximo | Tempo do login (p95) |
| ------------------ | ------- | ------- | ------ | -------------------- |
| 0 (base)           | 15      | **64**  | 170    | —                    |
| 1                  | 17      | **201** | 301    | 330                  |
| 2                  | 18      | **211** | 334    | 324                  |
| 3                  | 22      | **239** | 530    | 330                  |

Um login por segundo já triplica o p95 das outras rotas. Enquanto o bcrypt está calculando, a thread não atende mais ninguém, e quem chega nesse momento espera. Ainda está dentro do limite de 500 ms, mas um pico de logins no começo do expediente ou um ataque de força bruta distribuído piora isso rapidamente (veja o [teste anterior](#3-login)).

## O que fazer

Em ordem de prioridade:

1. **Feito — Tirar o bcrypt da thread principal.** Trocar o `bcryptjs` (JavaScript puro) pelo pacote nativo `bcrypt` (ou pelo `argon2`), que faz o cálculo no pool de threads do libuv. O login continua levando ~200 ms para quem faz login, mas para de travar as outras rotas, e vários logins passam a rodar em paralelo (4 threads por padrão, ajustável com `UV_THREADPOOL_SIZE`). Os hashes atuais (`$2a$`/`$2b$`) são compatíveis, então não é preciso pedir senha nova a ninguém. O custo 12 pode continuar. Depois, rodar de novo os cenários `login` e `login-mix` para confirmar.
2. **Feito — Proteger o login contra ataques de muitos IPs.** O limite atual (5 por minuto por IP e bloqueio por e-mail após 5 falhas) não segura um ataque distribuído: uns 5 logins por segundo, de IPs diferentes e com e-mails diferentes, deixam a API lenta para todo mundo. Opções: um limite global de logins simultâneos (ou por segundo) na rota, ou um limite no proxy ou WAF na frente da API. O item 1 aumenta bastante a margem, mas não resolve sozinho.
3. **Não aplicado por enquanto — Usar mais de um núcleo quando for preciso.** Hoje uma instância usa um núcleo. Para mais capacidade, rode várias instâncias (réplicas de container, PM2 em modo cluster ou o `cluster` do Node) atrás de um proxy. Antes disso:
   - o `@nestjs/throttler` guarda as contagens na memória de cada instância. Com várias instâncias, o limite por IP vira "limite × número de instâncias", a menos que o armazenamento seja compartilhado (Redis, por exemplo). O bloqueio de login por e-mail já está no banco (`login_attempts`) e continua valendo;
   - o pool do `pg` usa o padrão de 10 conexões por instância, sem configuração. Vale deixar o tamanho configurável por variável de ambiente e conferir se o total cabe no `max_connections` do PostgreSQL (100 no banco local).
4. **Olhar `available-slots` e `GET /professionals` se a base crescer.** São as rotas mais pesadas sob carga (p95 de 956 e 689 ms no estresse) e as primeiras a ficar lentas. Com o tráfego normal estão bem (49 e 47 ms), então não é urgente. O ponto de partida é medir quantas consultas cada uma faz por requisição.
5. **Busca de clientes com índice.** A busca usa `unaccent(nome) ILIKE '%termo%'`, que percorre a tabela inteira. Com 2.000 clientes ela está entre as rotas mais rápidas (p95 de 30 ms), mas o custo cresce junto com a base. Se a base passar de dezenas de milhares de clientes, um índice trigram (`pg_trgm`) resolve.

O guard de JWT faz 2 consultas por requisição (usuário e token revogado). Isso aparece no tempo de `GET /auth/me` (p95 de 20 ms) e é o preço de o logout e a inativação valerem na hora. Não recomendo mexer agora.

## Depois das mudanças

As recomendações 1 e 2 foram aplicadas (a 3, com Redis, ficou de fora: uma instância tem folga para o salão):

- **`bcrypt` nativo no lugar do `bcryptjs`** ([`password-hasher.ts`](../src/auth/password/password-hasher.ts)). O cálculo roda no pool de threads do libuv, fora da thread que atende as outras rotas. Os hashes gravados antes continuam valendo, então ninguém precisa trocar a senha.
- **Pool de 16 threads** ([`threadpool.ts`](../src/threadpool.ts), variável `UV_THREADPOOL_SIZE`). Com as 4 threads padrão, uma rajada de logins logo depois de a API subir ocupava todas elas, e as consultas de DNS das novas conexões com o banco esperavam atrás: o p95 dos 20 logins simultâneos ficava em ~3,2 s, acima da meta. Com 16, ~0,45 s.
- **Limite global de operações de senha.** Com 32 operações em andamento, de todos os IPs somados, as próximas recebem `429` na hora, sem contar como falha para o bloqueio por e-mail. Isso segura a fila (e a espera) mesmo num ataque vindo de muitos IPs. Veja [limite de operações de senha](autenticacao.md#limite-de-operações-de-senha).

As medições abaixo usaram o mesmo ambiente, banco e massa de dados da primeira rodada. O "antes" do cenário de 20 logins simultâneos foi medido com o build do commit `7a826a8` (ainda com `bcryptjs`).

**RF01-NF05: 20 usuários fazendo login ao mesmo tempo** (cenário `login-burst`, 100 logins, API recém-iniciada):

| Versão                                   | Mediana | p90   | p95       | Máximo | Meta (p95 < 3 s) |
| ---------------------------------------- | ------- | ----- | --------- | ------ | ---------------- |
| Antes (`bcryptjs`)                       | 3.800   | 6.014 | **6.644** | 9.997  | ✗ Reprovado      |
| `bcrypt` nativo, 4 threads (a frio)      | 582     | 845   | 3.193     | 3.571  | ✗ No limite      |
| `bcrypt` nativo, 4 threads (aquecido)    | 925     | 934   | 938       | 1.027  | ✓                |
| **Final: `bcrypt` nativo, 16 threads**   | **258–319** | **414–445** | **437–474** | **539–614** | ✓ Aprovado |

O final mostra a faixa de duas rodadas, cada uma com a API recém-iniciada.

**Logins atrasando as outras rotas** (cenário `login-mix`, 20 usuários em uso normal; tempo das outras rotas, sem contar os logins):

| Logins por segundo | p95 antes | p95 depois | Tempo do login (p95) depois |
| ------------------ | --------- | ---------- | --------------------------- |
| 0 (base)           | 64        | 53         | —                           |
| 1                  | 201       | **50**     | 379                         |
| 3                  | 239       | **59**     | 456                         |

Os logins deixaram de atrasar as outras rotas: as diferenças em relação à base estão dentro da variação entre rodadas.

**Login em taxa crescente** (cenário `login`, de 2 a 20 logins por segundo):

| Indicador                | Antes                                   | Depois                         |
| ------------------------ | --------------------------------------- | ------------------------------ |
| Logins concluídos        | 794 de 1.343 (59%)                      | 3.027 de 3.044 (99,4%)         |
| Logins nem iniciados     | 1.540                                   | 0                              |
| Tempo de resposta        | mediana 42,6 s, p95 60 s                | mediana 190 ms, **p95 337 ms**, máximo 724 ms |
| `429` do limite global   | —                                       | 0 (a fila não chegou a 32)     |
| Erros no log da API      | 0                                       | 0                              |

As 17 requisições que faltam (0,6%) não chegaram à API: o k6 não conseguiu abrir a conexão (`dial: i/o timeout`) pela rede do Docker Desktop (`host.docker.internal`). O mesmo número se repetiu em duas rodadas, sem nenhum erro registrado na API, o que aponta para a rede do ambiente de teste e não para a aplicação (veja [limitações](#limitações)).

## Limitações

- **Tudo rodou na mesma máquina.** API, PostgreSQL e k6 dividiram a CPU, e o k6 acessou a API pela rede virtual do Docker. Os números servem para **comparar** (antes e depois de uma mudança, uma rota com a outra), não como capacidade garantida de produção. Para isso, rode os cenários contra um ambiente com o mesmo tamanho de máquina e de banco da produção, com o gerador em outra máquina.
- **Base pequena.** 2.000 clientes e 3.600 agendamentos. Consultas que hoje são rápidas podem mudar com uma base de anos de uso.
- **Rotas fora do teste:** faturamento e relatório em PDF (`/billing`), auditoria (`/audit-logs`), histórico do cliente, cadastros (usuários, serviços, categorias, especialidades), edição e mudança de status de agendamentos, e recuperação de senha.
- **Rate limiting contornado de propósito.** Cada iteração usou um IP próprio. Isso imita muitos clientes diferentes, mas deixa de fora o custo de um IP que estoura o limite e recebe `429`.
- **Conexões recusadas pela rede do Docker.** Com muitas conexões novas por segundo, cerca de 0,6% das tentativas do k6 não conseguiram conectar (`dial: i/o timeout`), sem erro na API. Num ambiente de homologação, com o gerador em outra máquina, isso deve desaparecer; se não desaparecer, vale investigar.
- **Duração curta.** Nenhum cenário passou de 9 minutos, então vazamentos de memória lentos não aparecem. No estresse, a memória subiu até ~530 MB com a fila cheia; ela não foi acompanhada depois do fim.
- **Os `409` contam como falha no k6.** Nos cenários com criação de agendamento, o `http_req_failed` inclui os horários disputados. Os checks, que aceitam `201` e `409`, ficaram em 100% em todos os cenários menos o de login.
