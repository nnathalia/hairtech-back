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

API back-end do sistema HairTech, voltado a salões de beleza. Ela cuida da autenticação, da gestão dos usuários do salão (administradores, recepcionistas e profissionais), do cadastro de clientes, do catálogo de serviços, dos agendamentos, das notificações e da auditoria. É consumida pelo front-end da aplicação.

**Principais funcionalidades**

- Login com JWT e controle de acesso por perfil (`ADMIN`, `RECEPTIONIST`, `PROFESSIONAL`)
- Bloqueio do login por 15 minutos após 5 tentativas malsucedidas para o mesmo e-mail
- Primeiro acesso e recuperação de senha com link de uso único enviado por e-mail (SMTP), indicação dos usuários com primeiro acesso pendente, reenvio do link de primeiro acesso pelo administrador e troca da própria senha informando a atual, sempre com confirmação da nova senha
- Falhas no envio do e-mail de primeiro acesso não desfazem o cadastro: ficam na auditoria e notificam os administradores
- Cadastro, listagem, edição (nome, e-mail, status e perfil de acesso) e exclusão de usuários; a senha é definida só pelo próprio usuário
- Troca de perfil pelo administrador (exceto o próprio): quem passa a ser profissional ganha especialidades e jornada (ou recupera as que tinha), e um profissional só deixa o perfil sem agendamentos futuros
- Profissionais com uma ou mais especialidades e uma jornada de trabalho (dias de atendimento), definidas no cadastro do usuário
- Faixas de horário cadastradas pelo próprio profissional nos dias autorizados (várias por dia, sem sobreposição, como antes e depois do almoço), com prioridade sobre o turno padrão
- Turno padrão único do estabelecimento, com uma ou mais faixas de horário (para representar o almoço): editar as faixas atualiza a jornada de todos os profissionais que seguem o turno
- Opção "manter conectado" no login (token de 30 dias em vez de 24 horas)
- Logout por dispositivo e encerramento de todas as sessões quando a senha muda, o usuário é inativado ou o perfil dele é trocado
- Cadastro de clientes com busca por nome ou telefone e paginação, data de cadastro ("Cliente desde"), quantidade de visitas e última visita, e ordenação pela última visita
- Cadastro de categorias de serviços, com nome único (sem diferenciar maiúsculas e acentos)
- Cadastro de especialidades dos profissionais, com nome único (sem diferenciar maiúsculas e acentos)
- Cadastro de serviços com categoria, especialidade exigida, duração, preço e status, e listagem com filtros
- Agendamentos que conferem especialidade, dia de atendimento, faixa de horário e conflito de horários do profissional, com fluxo de status (agendado, confirmado, em andamento, concluído, cancelado, não compareceu) e início automático no horário marcado
- Listagem dos profissionais ativos para administradores e recepcionistas, com filtro pelos que podem executar um serviço (têm a especialidade exigida)
- Histórico do cliente com os atendimentos concluídos, o total de atendimentos e o valor acumulado
- Horários disponíveis para agendar, de 30 em 30 minutos a partir do início de cada faixa do profissional, com os ocupados marcados como indisponíveis
- Notificações para os profissionais quando seus agendamentos são criados, remarcados, transferidos, confirmados ou cancelados, e para administradores e recepcionistas quando um profissional conclui um atendimento ou marca falta, com contador de não lidas
- Faturamento sobre os atendimentos concluídos, com comparação com o período anterior, faturamento por semana e por serviço, profissional e categoria, e relatório em PDF (só para o administrador)
- Auditoria de acessos e de todas as alterações (quem fez o quê, com qual perfil e quando), consultada e filtrada pelo administrador
- Verificação de saúde da API e do banco de dados
- Documentação interativa (Scalar/OpenAPI) em ambiente de desenvolvimento
- Deploy em produção com Docker, com as migrações aplicadas antes da API subir

## Documentação

| Documento                                         | O que tem                                                                                                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Rotas da API](docs/endpoints.md)                 | Todas as rotas, com parâmetros, exemplos de requisição e resposta e códigos de erro. Também o padrão de erros, a paginação, os filtros e o rate limiting |
| [Autenticação e permissões](docs/autenticacao.md) | Login com JWT, sessões, perfis de acesso, fluxo e regras de senha                                                                                        |
| [Configuração e ambiente](docs/configuracao.md)   | Variáveis de ambiente, e-mail (SMTP), monitoramento (NestJS Observe) e Docker                                                                            |
| [Desenvolvimento](docs/desenvolvimento.md)        | Testes, integração contínua (CI) e estrutura de pastas                                                                                                   |
| [Deploy em produção](docs/deploy.md)              | Imagem Docker, preparação do servidor, `.env` de produção, deploy e operação                                                                             |

## Tecnologias

| Categoria        | Tecnologia                                                |
| ---------------- | --------------------------------------------------------- |
| Linguagem        | TypeScript                                                |
| Framework        | [NestJS](https://nestjs.com) 12 (Express)                 |
| Banco de dados   | PostgreSQL 16                                             |
| ORM e migrations | [Drizzle ORM](https://orm.drizzle.team) + drizzle-kit     |
| Autenticação     | JWT (`@nestjs/jwt`) e bcrypt (pacote nativo `bcrypt`)     |
| Validação        | class-validator e class-transformer                       |
| Segurança        | helmet e `@nestjs/throttler` (rate limiting)              |
| Documentação     | `@nestjs/swagger` + Scalar                                |
| Testes           | Jest e Supertest; k6 (via Docker) nos testes de carga     |
| Qualidade        | oxlint e Prettier                                         |
| CI               | GitHub Actions                                            |
| Deploy           | Docker e Docker Compose                                   |
| Monitoramento    | NestJS Observe (`@nestjs/observe`)                        |
| Eventos internos | `@nestjs/event-emitter` (agendamentos geram notificações) |
| Jobs agendados   | `@nestjs/schedule` (início automático dos agendamentos)   |
| E-mail           | `@nestjs/mail` (SMTP); Mailpit em desenvolvimento          |
| Relatórios PDF   | `pdfkit` (relatório de faturamento), com as fontes Schibsted Grotesk e Hanken Grotesk (`@fontsource`) |

## Pré-requisitos

- [Node.js](https://nodejs.org) 22.12 ou superior (ou 20.19+). Os pacotes do NestJS 12 são ESM e exigem essas versões.
- Para rodar os testes (Jest), Node.js 24.9 ou superior. Só a partir dessa versão o Jest carrega os pacotes ESM do NestJS 12. O CI usa o Node 24.
- npm (vem com o Node.js)
- [Docker](https://www.docker.com) com Docker Compose, para subir o PostgreSQL e o Mailpit (e-mails de desenvolvimento)
- Em produção, uma conta num provedor de e-mail com SMTP, como Brevo ou Resend (veja [E-mail](docs/configuracao.md#e-mail)), e um servidor com Docker (veja [Deploy em produção](docs/deploy.md))
- Git

## Instalação e execução local

1. Clone o repositório e instale as dependências:

   ```bash
   git clone https://github.com/nnathalia/hairtech-back.git
   cd hairtech-back
   npm install
   ```

2. Crie o arquivo `.env` a partir do exemplo e preencha os valores (veja [Configuração e ambiente](docs/configuracao.md)):

   ```bash
   cp .env.example .env
   ```

3. Gere um segredo para o JWT e cole em `JWT_SECRET`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

4. Suba o PostgreSQL e o Mailpit:

   ```bash
   docker compose up -d
   ```

   Os e-mails de primeiro acesso e de recuperação de senha enviados em desenvolvimento aparecem em `http://localhost:8025`.

5. Crie as tabelas e o administrador inicial:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   As migrations ativam as extensões `unaccent` (buscas sem acentos e nomes únicos) e `btree_gist` (impede agendamentos e faixas de horário sobrepostos do mesmo profissional) do PostgreSQL. O usuário do banco precisa ter permissão para criar extensões. No Docker Compose do projeto ele já tem; num banco gerenciado (em nuvem), confirme essa permissão ou peça para quem administra o banco ativar as extensões.

6. Inicie a API em modo de desenvolvimento:

   ```bash
   npm run start:dev
   ```

A API sobe em `http://localhost:3000`, e a documentação interativa fica em `http://localhost:3000/docs`. O JSON do OpenAPI fica em `http://localhost:3000/docs/json`, útil para importar no Postman ou no Insomnia.

> A documentação (`/docs`) pede login de administrador, com o e-mail e a senha do sistema. Em desenvolvimento ela fica sempre ligada; em produção, só com `DOCS_ENABLED=true` (veja [Documentação da API](docs/deploy.md#documentação-da-api)).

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
| `npm run load:test -- <cenário>` | Roda um teste de carga com o k6 (veja [testes de carga](docs/desenvolvimento.md#testes-de-carga)) |

## Licença

Projeto desenvolvido como Trabalho de Conclusão de Curso (TCC). Não recebe contribuições externas.

Projeto privado (`UNLICENSED`). Todos os direitos reservados.
