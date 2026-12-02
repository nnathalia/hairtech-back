import { ConfigService } from '@nestjs/config';
import { InMemoryMailTransport, type MailModuleOptions, SmtpTransport } from '@nestjs/mail';

/**
 * @nestjs/mail options read from the validated environment. Every environment uses SMTP, so
 * changing provider (Mailpit locally, Brevo or Resend in production) only changes the .env.
 * Tests get an in-memory mailbox and never open a connection.
 */
export function mailOptions(config: ConfigService): MailModuleOptions {
  const from = config.get<string>('MAIL_FROM') || 'HairTech <nao-responda@hairtech.local>';
  if (config.get<string>('NODE_ENV') === 'test') {
    return { transport: new InMemoryMailTransport(), from, retry: false };
  }

  const user = config.get<string>('MAIL_USER');
  const pass = config.get<string>('MAIL_PASSWORD');
  return {
    // Port 465 turns on implicit TLS; 587 upgrades with STARTTLS (required, except on
    // localhost, where Mailpit runs without TLS)
    transport: new SmtpTransport({
      host: config.getOrThrow<string>('MAIL_HOST'),
      port: config.getOrThrow<number>('MAIL_PORT'),
      auth: user && pass ? { user, pass } : undefined,
      // A down server answers within seconds, not the library's default half minute
      timeouts: { connect: '10s', greeting: '10s', command: '30s' },
    }),
    from,
    // 3 attempts with a short backoff: the admin resending a link waits for it
    retry: { attempts: 3, backoff: { delay: '500ms', maxDelay: '2s' } },
  };
}
