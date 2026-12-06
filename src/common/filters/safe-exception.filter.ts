import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  IntrinsicException,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import { STATUS_CODES } from 'http';

export const INTERNAL_ERROR = 'Ocorreu um erro inesperado. Tente novamente em instantes.';
export const TOO_MANY_REQUESTS =
  'Muitas requisições em pouco tempo. Aguarde um instante e tente novamente.';

/**
 * Messages for the errors that Nest, Express and body-parser produce themselves, in English and
 * sometimes with the route ("Cannot GET /x"). The front-end shows "message" as it comes.
 */
const FRAMEWORK_MESSAGES: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Os dados enviados são inválidos',
  [HttpStatus.UNAUTHORIZED]: 'Faça login para continuar',
  [HttpStatus.FORBIDDEN]: 'Você não tem permissão para acessar este recurso',
  [HttpStatus.NOT_FOUND]: 'Recurso não encontrado',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'Operação não permitida',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Os dados enviados são grandes demais',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'Formato dos dados não suportado',
  [HttpStatus.TOO_MANY_REQUESTS]: TOO_MANY_REQUESTS,
  [HttpStatus.SERVICE_UNAVAILABLE]:
    'Serviço indisponível no momento. Tente novamente em instantes.',
};

function isHttpError(value: unknown): boolean {
  return (
    value instanceof Error &&
    typeof (value as { expose?: unknown }).expose === 'boolean' &&
    typeof (value as { statusCode?: unknown }).statusCode === 'number'
  );
}

/**
 * Whether the message of the exception was written by the framework, not by this app: the
 * app's messages are all in Portuguese and never fall in these cases.
 */
function isFrameworkMessage(exception: HttpException, message: unknown): boolean {
  const status = exception.getStatus();
  // Errors of body-parser and Express (e.g. body too large), mapped by the adapter with the cause
  if (isHttpError(exception.cause)) return true;
  if (typeof message !== 'string') return false;
  // Exceptions thrown without a message: "Not Found", "Internal Server Error"...
  if (message.toLowerCase() === STATUS_CODES[status]?.toLowerCase()) return true;
  if (status === HttpStatus.NOT_FOUND && /^Cannot [A-Z]+ /.test(message)) return true;
  // A guard that answers false
  if (status === HttpStatus.FORBIDDEN && message === 'Forbidden resource') return true;
  if (status === HttpStatus.TOO_MANY_REQUESTS && message.startsWith('ThrottlerException')) {
    return true;
  }
  // Invalid JSON (body-parser's SyntaxError) or an invalid %-encoding in the URL (URIError),
  // which the adapter turns into a 400 with the parser's message
  return (
    status === HttpStatus.BAD_REQUEST &&
    (message.includes('JSON') || message.startsWith('Failed to decode param'))
  );
}

/**
 * Two jobs, for every error that reaches the client:
 * - Drizzle puts the query *values* in its error message (password hashes, token hashes,
 *   e-mails...), and Nest's default handler logs the whole error. Database errors are logged
 *   without the values.
 * - Nothing in English or technical reaches the screen: unexpected errors answer a generic 500
 *   in Portuguese, and the framework's own messages (unknown route, invalid JSON, rate limit...)
 *   are swapped for Portuguese ones. The app's messages go as they are.
 */
@Catch()
export class SafeExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('ExceptionsHandler');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (exception instanceof DrizzleQueryError) {
      const cause = exception.cause as (Error & { code?: string }) | undefined;
      // Postgres error messages don't carry values (those live in "detail", which we skip)
      this.logger.error(
        `Database query failed${cause?.code ? ` [${cause.code}]` : ''}: ${cause?.message ?? 'unknown error'}\n` +
          `query: ${exception.query}`,
      );
      return super.catch(new InternalServerErrorException(INTERNAL_ERROR), host);
    }

    if (exception instanceof HttpException) {
      return super.catch(this.translate(exception), host);
    }

    // Not an HttpException: http-errors from a middleware keep their status, anything else is
    // a bug. Logged like Nest's default handler does, then answered without the details
    const status = isHttpError(exception)
      ? (exception as { statusCode: number }).statusCode
      : HttpStatus.INTERNAL_SERVER_ERROR;
    if (status >= 500 && !(exception instanceof IntrinsicException)) {
      this.logger.error(exception);
    }
    return super.catch(this.friendly(status), host);
  }

  private translate(exception: HttpException): HttpException {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const message =
      typeof response === 'object' && response !== null
        ? (response as { message?: unknown }).message
        : response;
    return isFrameworkMessage(exception, message) ? this.friendly(status) : exception;
  }

  private friendly(status: number): HttpException {
    const message =
      FRAMEWORK_MESSAGES[status] ??
      (status >= 500 ? INTERNAL_ERROR : FRAMEWORK_MESSAGES[HttpStatus.BAD_REQUEST]);
    return new HttpException(
      { statusCode: status, message, error: STATUS_CODES[status] ?? 'Error' },
      status,
    );
  }
}
