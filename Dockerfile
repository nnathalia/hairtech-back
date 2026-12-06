# Imagem de produção da API. Gerada no servidor, no deploy manual (veja docs/deploy.md):
#   docker build -t hairtech-back:$(git rev-parse --short HEAD) -t hairtech-back:latest .

# Node 24: os pacotes ESM do NestJS 12 carregam via require(esm), o mesmo usado no CI
FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
# Compila e remove as dependências de desenvolvimento antes de copiar o node_modules
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app

# Arquivos do root, só de leitura para o usuário "node", que roda a API
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Migrações aplicadas pelo serviço "migrate" (dist/db/migrate.js)
COPY drizzle ./drizzle
# Logos da documentação da API (/docs/assets), quando DOCS_USER e DOCS_PASSWORD estão preenchidos
COPY docs/assets ./docs/assets

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:' + (process.env.PORT || 3000) + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "dist/main.js"]
