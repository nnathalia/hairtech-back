import { ConfigService } from '@nestjs/config';
import { InMemoryMailTransport, SmtpTransport } from '@nestjs/mail';
import { observeOptions, skipInstrumentation } from './observe';

describe('observeOptions', () => {
  const configWith = (env: Record<string, string>) => new ConfigService(env);

  it('reads the key pair from the environment', () => {
    const options = observeOptions(
      configWith({
        NODE_ENV: 'production',
        OBSERVE_APP_KEY: 'chave',
        OBSERVE_APP_SECRET: 'segredo',
      }),
    );

    expect(options).toMatchObject({
      enabled: true,
      serviceId: 'hairtech-api',
      appKey: 'chave',
      appSecret: 'segredo',
    });
  });

  it('is off in tests, so test runs never report traffic', () => {
    expect(observeOptions(configWith({ NODE_ENV: 'test' })).enabled).toBe(false);
  });

  it('leaves the mail transports uninstrumented (its proxy breaks their private fields)', () => {
    expect(skipInstrumentation(new SmtpTransport({ host: 'localhost' }))).toBe(true);
    expect(skipInstrumentation(new InMemoryMailTransport())).toBe(true);
    expect(skipInstrumentation({})).toBe(false);
  });

  it('stays on in development', () => {
    expect(observeOptions(configWith({ NODE_ENV: 'development' })).enabled).toBe(true);
  });
});
