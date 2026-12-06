/** Onde fica a documentação interativa da API (Scalar). */
export const DOCS_PATH = '/docs';

/** Cookie com o token de login do administrador, válido só nas rotas de /docs. */
export const DOCS_COOKIE = 'hairtech_docs';

/** Rotas de /docs abertas sem login: a página de login, o logout e os logos. */
export function isPublicDocsPath(path: string): boolean {
  return path === '/login' || path === '/logout' || path.startsWith('/assets/');
}

/** Valor de um cookie no cabeçalho Cookie, sem depender do cookie-parser. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      const value = part.slice(separator + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}
