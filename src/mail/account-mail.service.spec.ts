import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Mailer } from '@nestjs/mail';
import type { AuditService } from '../audit/audit.service';
import { AccountMailEvents } from './account-mail.events';
import { AccountMailService } from './account-mail.service';

const ADMIN_ID = '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f';
const ANA = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Ana Souza',
  email: 'ana.souza@exemplo.com',
};

/** Lets the background send (a few chained promises) finish. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('AccountMailService', () => {
  const send = jest.fn();
  const record = jest.fn();
  const emit = jest.fn();
  const service = new AccountMailService(
    { send } as unknown as Mailer,
    new ConfigService({ FRONTEND_URL: 'http://localhost:5173' }),
    { record } as unknown as AuditService,
    { emit } as unknown as EventEmitter2,
  );

  beforeEach(() => {
    send.mockReset().mockResolvedValue({ messageId: '<id@hairtech>' });
    record.mockReset().mockResolvedValue(undefined);
    emit.mockReset();
    // The failures are logged on purpose; keep the test output clean
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('sends the first-access link to the user, pointing at the front-end page', async () => {
    await service.sendFirstAccess(ANA, 'abc123');
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ANA.email,
        subject: 'Defina sua senha de acesso ao HairTech',
      }),
    );
    const [{ html }] = send.mock.calls[0] as [{ html: unknown }];
    expect(String(html)).toContain('http://localhost:5173/primeiro-acesso?token=abc123');
  });

  it('first access in the background: nothing is recorded when the e-mail goes out', async () => {
    service.sendFirstAccessInBackground(ANA, 'abc123', ADMIN_ID);
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
    expect(record).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('first access in the background: a failure is audited and the admins are told', async () => {
    send.mockRejectedValue(new Error('connect ECONNREFUSED'));
    expect(() => service.sendFirstAccessInBackground(ANA, 'abc123', ADMIN_ID)).not.toThrow();
    await settle();
    expect(record).toHaveBeenCalledWith({
      userId: ADMIN_ID,
      module: 'Usuários',
      action: 'Falha no envio de e-mail',
      target: { id: ANA.id, name: 'Ana Souza' },
      description: 'Não foi possível enviar o link de primeiro acesso para "Ana Souza".',
    });
    expect(emit).toHaveBeenCalledWith(AccountMailEvents.FIRST_ACCESS_FAILED, { user: ANA });
  });

  it('password reset in the background: sends the link to the reset page', async () => {
    service.sendPasswordResetInBackground(ANA, 'xyz789');
    await settle();
    const [{ to, html }] = send.mock.calls[0] as [{ to: string; html: unknown }];
    expect(to).toBe(ANA.email);
    expect(String(html)).toContain('http://localhost:5173/redefinir-senha?token=xyz789');
  });

  it('password reset in the background: a failure is audited, without telling the admins', async () => {
    send.mockRejectedValue(new Error('550 mailbox unavailable'));
    service.sendPasswordResetInBackground(ANA, 'xyz789');
    await settle();
    expect(record).toHaveBeenCalledWith({
      userId: ANA.id,
      module: 'Autenticação',
      action: 'Recuperar senha',
      description: 'Falha no envio do e-mail de recuperação de senha',
    });
    expect(emit).not.toHaveBeenCalled();
  });

  it('an audit failure never escapes the background send', async () => {
    send.mockRejectedValue(new Error('timeout'));
    record.mockRejectedValue(new Error('db down'));
    service.sendFirstAccessInBackground(ANA, 'abc123', ADMIN_ID);
    await settle();
    expect(emit).toHaveBeenCalled();
  });
});
