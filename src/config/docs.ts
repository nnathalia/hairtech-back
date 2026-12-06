import type { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { NextFunction, Request, Response } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const DOCS_PATH = '/docs';

/** Credenciais do login da documentação, ou `null` se a rota fica livre. */
export type DocsCredentials = { user: string; password: string };

/**
 * Como a documentação fica disponível:
 * - desenvolvimento: sempre, sem login;
 * - fora dele: só com DOCS_USER e DOCS_PASSWORD preenchidos, atrás de login;
 * - sem as duas variáveis: a rota não existe (404).
 */
export function docsAccess(
  config: ConfigService,
): { enabled: false } | { enabled: true; credentials: DocsCredentials | null } {
  if (config.get<string>('NODE_ENV') === 'development') {
    return { enabled: true, credentials: null };
  }
  const user = config.get<string>('DOCS_USER');
  const password = config.get<string>('DOCS_PASSWORD');
  if (!user || !password) return { enabled: false };
  return { enabled: true, credentials: { user, password } };
}

/** Compara em tempo constante: o tempo de resposta não revela quantos caracteres batem. */
function safeEqual(a: string, b: string): boolean {
  const hash = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/**
 * Login HTTP Basic: o navegador abre a janela de usuário e senha e repete as
 * credenciais nas chamadas seguintes (JSON e imagens da documentação).
 */
export function docsBasicAuth({ user, password }: DocsCredentials) {
  return (req: Request, res: Response, next: NextFunction) => {
    const [scheme, encoded] = (req.headers.authorization ?? '').split(' ');
    if (scheme === 'Basic' && encoded) {
      const decoded = Buffer.from(encoded, 'base64').toString('utf8');
      const separator = decoded.indexOf(':');
      if (separator >= 0) {
        // As duas comparações sempre rodam, para o tempo não indicar qual campo errou
        const userOk = safeEqual(decoded.slice(0, separator), user);
        const passwordOk = safeEqual(decoded.slice(separator + 1), password);
        if (userOk && passwordOk) {
          next();
          return;
        }
      }
    }
    res
      .status(401)
      .set('WWW-Authenticate', 'Basic realm="HairTech API - Docs", charset="UTF-8"')
      .set('Cache-Control', 'no-store')
      .json({ statusCode: 401, message: 'Informe usuário e senha da documentação' });
  };
}

/** Monta a documentação (Scalar + JSON do OpenAPI) em /docs, quando liberada. */
export function setupDocs(app: INestApplication, config: ConfigService, port: number): boolean {
  const access = docsAccess(config);
  if (!access.enabled) return false;

  // O login vem antes de tudo em /docs: interface, JSON e imagens
  if (access.credentials) {
    app.use(DOCS_PATH, docsBasicAuth(access.credentials));
  }

  const isDevelopment = !access.credentials;
  const builder = new DocumentBuilder()
    .setTitle('HairTech API')
    .setDescription(
      `<img src="${DOCS_PATH}/assets/logo-green.svg" alt="HairTech Studio 1.0" width="240">\n\n` +
        'API do sistema HairTech: autenticação e gestão dos usuários do salão.',
    )
    .setVersion('1.0')
    .addTag('Saúde', 'Status da API e do banco de dados')
    .addBearerAuth();
  // Em produção, as chamadas de teste vão para o mesmo endereço em que a documentação abriu
  if (isDevelopment) {
    builder.addServer(`http://localhost:${port}`, 'Local');
  } else {
    builder.addServer('/', 'Este servidor');
  }
  const document = SwaggerModule.createDocument(app, builder.build());

  // Logos usados na documentação. Só os arquivos desta lista são servidos,
  // para a rota não dar acesso a outros arquivos do servidor
  const docsAssets = ['logo.svg', 'logo-green.svg', 'logo-white.svg', 'logo-black.svg', 'icon.svg'];
  app.getHttpAdapter().get(`${DOCS_PATH}/assets/:file`, (req: Request, res: Response) => {
    const file = String(req.params.file);
    if (!docsAssets.includes(file)) {
      res.status(404).end();
      return;
    }
    // Sem o arquivo (ex.: imagem gerada sem docs/assets), 404 em vez de erro 500
    let svg: Buffer;
    try {
      svg = readFileSync(join(process.cwd(), 'docs', 'assets', file));
    } catch {
      res.status(404).end();
      return;
    }
    res.type('image/svg+xml').send(svg);
  });

  // JSON do OpenAPI (útil para importar no Insomnia, Postman, front etc.)
  app.getHttpAdapter().get(`${DOCS_PATH}/json`, (_req: Request, res: Response) => {
    res.json(document);
  });

  // Interface do Scalar
  app.use(
    DOCS_PATH,
    apiReference({
      content: document,
      theme: 'default',
      pageTitle: 'HairTech API - Docs',
      favicon: `${DOCS_PATH}/assets/icon.svg`,
      // Verde da marca como cor de destaque, nos temas claro e escuro
      customCss: `
        .light-mode { --scalar-color-accent: #1F3D34; }
        .dark-mode { --scalar-color-accent: #7FB59F; }
      `,
    }),
  );
  return true;
}
