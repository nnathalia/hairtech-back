import { ConfigService } from '@nestjs/config';
import { createObserveModule, type ObserveOptions } from '@nestjs/observe';

/** NestJS Observe: traces, errors and runtime metrics. `ObserveInstrument` goes to NestFactory.create(). */
export const { ObserveModule, ObserveInstrument } = createObserveModule();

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
