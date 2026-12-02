import { ConfigService } from '@nestjs/config';
import { MailTransport } from '@nestjs/mail';
import { createObserveModule, type ObserveOptions } from '@nestjs/observe';

/**
 * Providers Observe leaves untouched. The proxy it puts around a provider breaks the private
 * (#) fields of the mail transports ("Cannot read private member"), so no e-mail went out.
 * Mailer#send still gets its span.
 */
export const skipInstrumentation = (instance: unknown): boolean =>
  instance instanceof MailTransport;

/**
 * NestJS Observe: traces, errors and runtime metrics. `ObserveInstrument` goes to
 * NestFactory.create(). skipInstrumentation goes here, not in observeOptions: providers are
 * instrumented as they are created, before the async options resolve.
 */
export const { ObserveModule, ObserveInstrument } = createObserveModule({ skipInstrumentation });

/**
 * Observe options read from the validated environment.
 * Off in tests, so test runs never report traffic. Without OBSERVE_APP_KEY and
 * OBSERVE_APP_SECRET nothing is sent, and the agent logs a warning at startup.
 */
export function observeOptions(config: ConfigService): ObserveOptions {
  return {
    enabled: config.get<string>('NODE_ENV') !== 'test',
    serviceId: 'hairtech-api',
    appKey: config.get<string>('OBSERVE_APP_KEY'),
    appSecret: config.get<string>('OBSERVE_APP_SECRET'),
  };
}
