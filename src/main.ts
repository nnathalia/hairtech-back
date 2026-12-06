// First: sets the size of libuv's thread pool before anything uses it (see threadpool.ts)
import './threadpool';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AppValidationPipe } from './common/pipes/app-validation.pipe';
import { NoEmojiPipe } from './common/pipes/no-emoji.pipe';
import { DOCS_PATH } from './api-docs/api-docs.constants';
import { docsEnabled, setupDocs } from './api-docs/api-docs.setup';
import { obsoleteEnvWarnings } from './config/env.validation';
import { ObserveInstrument } from './config/observe';

async function bootstrap() {
  // ObserveInstrument traces controllers, guards and providers for NestJS Observe
  const app = await NestFactory.create(AppModule, { instrument: ObserveInstrument });

  // NoEmojiPipe runs first: no field in any request may contain emojis
  app.useGlobalPipes(new NoEmojiPipe(), new AppValidationPipe());
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3000);
  // Só é desenvolvimento se estiver explícito: NODE_ENV ausente conta como produção
  const isDevelopment = config.get<string>('NODE_ENV') === 'development';

  // Variáveis que não são mais lidas: só um aviso, para um .env antigo não derrubar a API
  for (const warning of obsoleteEnvWarnings(process.env)) {
    Logger.warn(warning, 'Configuração');
  }

  // Atrás de proxy (Nginx, load balancer), usa o IP real do cliente (X-Forwarded-For) no limite
  // de tentativas. Informe o número de proxies na frente da API, ex.: TRUST_PROXY=1
  const trustProxy = config.get<string>('TRUST_PROXY');
  if (trustProxy) {
    app
      .getHttpAdapter()
      .getInstance()
      .set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  }

  // Cabeçalhos de segurança. O CSP fica desligado em dev e nas rotas da documentação,
  // porque a UI do Scalar carrega scripts externos
  const docsOn = docsEnabled(config);
  const strictHeaders = helmet();
  const relaxedHeaders = helmet({ contentSecurityPolicy: false });
  app.use((req: Request, res: Response, next: NextFunction) => {
    const isDocs = req.path === DOCS_PATH || req.path.startsWith(`${DOCS_PATH}/`);
    const headers = isDevelopment || (docsOn && isDocs) ? relaxedHeaders : strictHeaders;
    headers(req, res, next);
  });

  // CORS só para as origens listadas em CORS_ORIGIN (separadas por vírgula)
  const corsOrigins = config
    .get<string>('CORS_ORIGIN', '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.length) {
    app.enableCors({ origin: corsOrigins });
  }

  // Documentação: sempre em desenvolvimento; fora dele, só com DOCS_ENABLED=true. Só administradores entram
  const docsMounted = setupDocs(app, config, port);

  await app.listen(port);
  console.log(`API: http://localhost:${port}`);
  if (docsMounted) {
    console.log(`Docs: http://localhost:${port}${DOCS_PATH} (login de administrador)`);
  }
}
void bootstrap();
