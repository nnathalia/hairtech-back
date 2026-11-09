import { ArgumentsHost, Catch, InternalServerErrorException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { DrizzleQueryError } from 'drizzle-orm/errors';

/**
 * Drizzle puts the query *values* in its error message (password hashes, token hashes,
 * e-mails...), and Nest's default handler logs the whole error. This filter logs database
 * errors without the values and answers a generic 500. Everything else goes to Nest's default.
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
      return super.catch(new InternalServerErrorException(), host);
    }

    return super.catch(exception, host);
  }
}
