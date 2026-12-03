import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Mailer } from '@nestjs/mail';
import { AuditService } from '../audit/audit.service';
import { afterCommit, outsideTransaction } from '../db/transaction';
import {
  FIRST_ACCESS_PATH,
  firstAccessMail,
  type MailRecipient,
  passwordResetMail,
  RESET_PASSWORD_PATH,
  tokenLink,
} from './account-mail';
import { AccountMailEvents, type FirstAccessMailFailedEvent } from './account-mail.events';

/** The user the mail goes to. */
export type MailUser = MailRecipient & { id: string };

/**
 * Sends the account e-mails: the first-access link (RN03) and the password-reset link (RN04).
 * A failure never undoes what was saved: it is logged (with the user's id, never the e-mail
 * or the token), recorded in the audit trail and, for the first access, the admins are told
 * so they can resend the link.
 */
@Injectable()
export class AccountMailService {
  private readonly logger = new Logger(AccountMailService.name);

  constructor(
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  /** Sends the first-access link and waits for it. Throws the mail error when it fails. */
  async sendFirstAccess(user: MailUser, token: string): Promise<void> {
    const link = tokenLink(this.frontendUrl(), FIRST_ACCESS_PATH, token);
    await this.mailer.send({ to: user.email, ...firstAccessMail(user, link) });
  }

  /**
   * Sends the first-access link once the open transaction is committed (so the token exists
   * when the user clicks it), without making the request wait. actorUserId is the admin who
   * created the user, recorded in the audit trail if it fails.
   */
  sendFirstAccessInBackground(user: MailUser, token: string, actorUserId: string): void {
    this.inBackground(async () => {
      try {
        await this.sendFirstAccess(user, token);
      } catch (error) {
        this.logFailure(
          `Não foi possível enviar o link de primeiro acesso do usuário ${user.id}`,
          error,
        );
        await this.recordFailure({
          userId: actorUserId,
          module: 'Usuários',
          action: 'Falha no envio de e-mail',
          target: { id: user.id, name: user.name },
          description: `Não foi possível enviar o link de primeiro acesso para "${user.name}".`,
        });
        const event: FirstAccessMailFailedEvent = {
          user: { id: user.id, name: user.name, email: user.email },
        };
        this.events.emit(AccountMailEvents.FIRST_ACCESS_FAILED, event);
      }
    });
  }

  /**
   * Sends the password-reset link without making the request wait: the response time of
   * "forgot password" stays the same whether the e-mail exists or not.
   */
  sendPasswordResetInBackground(user: MailUser, token: string): void {
    this.inBackground(async () => {
      try {
        const link = tokenLink(this.frontendUrl(), RESET_PASSWORD_PATH, token);
        await this.mailer.send({ to: user.email, ...passwordResetMail(user, link) });
      } catch (error) {
        this.logFailure(
          `Não foi possível enviar o link de recuperação do usuário ${user.id}`,
          error,
        );
        await this.recordFailure({
          userId: user.id,
          module: 'Autenticação',
          action: 'Recuperar senha',
          description: 'Falha no envio do e-mail de recuperação de senha',
        });
      }
    });
  }

  private frontendUrl(): string {
    return this.config.getOrThrow<string>('FRONTEND_URL');
  }

  /** Runs after the commit, outside the transaction (it's already over), never throwing. */
  private inBackground(work: () => Promise<void>): void {
    afterCommit(() => {
      outsideTransaction(work).catch((error: unknown) =>
        this.logFailure('Falha inesperada ao enviar um e-mail', error),
      );
    });
  }

  private logFailure(message: string, error: unknown): void {
    this.logger.error(message, error instanceof Error ? error.stack : String(error));
  }

  /** record() logs its own failures; the catch only keeps the rejection from escaping. */
  private recordFailure(entry: Parameters<AuditService['record']>[0]): Promise<void> {
    return this.audit.record(entry).catch(() => undefined);
  }
}
