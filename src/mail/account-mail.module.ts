import { Module } from '@nestjs/common';
import { AccountMailService } from './account-mail.service';

/**
 * The account e-mails (first access and password reset). The Mailer comes from MailModule,
 * registered once in AppModule (it's global).
 */
@Module({
  providers: [AccountMailService],
  exports: [AccountMailService],
})
export class AccountMailModule {}
