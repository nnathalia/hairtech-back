import type { INestApplication } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { NextFunction, Request, Response } from 'express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { SessionUser } from '../auth/types/jwt-payload';
import { DOCS_COOKIE, DOCS_PATH, isPublicDocsPath, readCookie } from './api-docs.constants';

/**
 * A documentação fica ligada sempre em desenvolvimento e, fora dele, só com DOCS_ENABLED=true.
 * Nos dois casos, só administradores entram (login em /docs/login).
 */
export function docsEnabled(config: ConfigService): boolean {
  return (
    config.get<string>('NODE_ENV') === 'development' ||
    config.get<string>('DOCS_ENABLED') === 'true'
  );
}

/** Token do login da documentação: o cookie da página de login ou um Bearer (Postman, Insomnia). */
export function docsToken(req: Request): string | undefined {
  const cookie = readCookie(req.headers.cookie, DOCS_COOKIE);
  if (cookie) return cookie;
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' && token ? token : undefined;
}

/** Sessão de administrador válida, ou `null` (sem token, token inválido ou outro perfil). */
export async function adminSession(
  guard: Pick<JwtAuthGuard, 'authenticate'>,
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const session = await guard.authenticate(token);
    return session.role === 'ADMIN' ? session : null;
  } catch {
    return null;
  }
}

/**
 * Protege /docs: sem uma sessão de administrador, a página vai para o login e o JSON
 * responde 401. O login, o logout e os logos ficam abertos.
 */
export function docsSessionMiddleware(guard: Pick<JwtAuthGuard, 'authenticate'>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (isPublicDocsPath(req.path)) {
      next();
      return;
    }
    const session = await adminSession(guard, docsToken(req));
    if (session) {
      next();
      return;
    }
    res.set('Cache-Control', 'no-store');
    if (req.path === '/json') {
      res.status(401).json({
        statusCode: 401,
        message: 'Entre com uma conta de administrador em /docs/login ou envie o token (Bearer)',
      });
      return;
    }
    res.redirect(302, `${DOCS_PATH}/login`);
  };
}

/** Monta a documentação (Scalar + JSON do OpenAPI) em /docs, quando liberada. */
export function setupDocs(app: INestApplication, config: ConfigService, port: number): boolean {
  if (!docsEnabled(config)) return false;

  // O login vem antes de tudo em /docs: interface e JSON
  app.use(DOCS_PATH, docsSessionMiddleware(app.get(JwtAuthGuard)));

  const isDevelopment = config.get<string>('NODE_ENV') === 'development';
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
    res.set('Cache-Control', 'no-store').json(document);
  });

  // Interface do Scalar, só em /docs: /docs/login e /docs/logout ficam com o ApiDocsController
  app.getHttpAdapter().get(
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
