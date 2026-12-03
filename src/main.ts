// First: sets the size of libuv's thread pool before anything uses it (see threadpool.ts)
import './threadpool';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import helmet from 'helmet';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from './app.module';
import { NoEmojiPipe } from './common/pipes/no-emoji.pipe';
import { ObserveInstrument } from './config/observe';

async function bootstrap() {
  // ObserveInstrument traces controllers, guards and providers for NestJS Observe
  const app = await NestFactory.create(AppModule, { instrument: ObserveInstrument });

  // NoEmojiPipe runs first: no field in any request may contain emojis
  app.useGlobalPipes(new NoEmojiPipe(), new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3000);
  // Só é desenvolvimento se estiver explícito: NODE_ENV ausente conta como produção
  const isDevelopment = config.get<string>('NODE_ENV') === 'development';

  // Atrás de proxy (Nginx, load balancer), usa o IP real do cliente (X-Forwarded-For) no limite
  // de tentativas. Informe o número de proxies na frente da API, ex.: TRUST_PROXY=1
  const trustProxy = config.get<string>('TRUST_PROXY');
  if (trustProxy) {
    app
      .getHttpAdapter()
      .getInstance()
      .set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
  }

  // Cabeçalhos de segurança. O CSP fica desligado em dev porque a UI do Scalar carrega scripts externos
  app.use(helmet({ contentSecurityPolicy: isDevelopment ? false : undefined }));

  // CORS só para as origens listadas em CORS_ORIGIN (separadas por vírgula)
  const corsOrigins = config
    .get<string>('CORS_ORIGIN', '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (corsOrigins.length) {
    app.enableCors({ origin: corsOrigins });
  }

  // Documentação da API só fica disponível em desenvolvimento
  if (isDevelopment) {
    // Gera o documento OpenAPI (continua usando @nestjs/swagger)
    const config = new DocumentBuilder()
      .setTitle('HairTech API')
      .setDescription(
        '<img src="/docs/assets/logo-green.svg" alt="HairTech Studio 1.0" width="240">\n\n' +
          'API do sistema HairTech: autenticação e gestão dos usuários do salão.',
      )
      .setVersion('1.0')
      .addServer(`http://localhost:${port}`, 'Local')
      .addTag('Saúde', 'Status da API e do banco de dados')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);

    // Logos usados na documentação. Só os arquivos desta lista são servidos,
    // para a rota não dar acesso a outros arquivos do servidor
    const docsAssets = [
      'logo.svg',
      'logo-green.svg',
      'logo-white.svg',
      'logo-black.svg',
      'icon.svg',
    ];
    app.getHttpAdapter().get('/docs/assets/:file', (req, res) => {
      const file = String(req.params.file);
      if (!docsAssets.includes(file)) {
        res.status(404).end();
        return;
      }
      res.type('image/svg+xml').send(readFileSync(join(process.cwd(), 'docs', 'assets', file)));
    });

    // JSON do OpenAPI (útil para importar no Insomnia, Postman, front etc.)
    app.getHttpAdapter().get('/docs/json', (_req, res) => {
      res.json(document);
    });

    // Interface do Scalar
    app.use(
      '/docs',
      apiReference({
        content: document,
        theme: 'default',
        pageTitle: 'HairTech API - Docs',
        favicon: '/docs/assets/icon.svg',
        // Verde da marca como cor de destaque, nos temas claro e escuro
        customCss: `
          .light-mode { --scalar-color-accent: #1F3D34; }
          .dark-mode { --scalar-color-accent: #7FB59F; }
        `,
      }),
    );
  }

  await app.listen(port);
  console.log(`API: http://localhost:${port}`);
  if (isDevelopment) {
    console.log(`Docs: http://localhost:${port}/docs`);
  }
}
void bootstrap();
