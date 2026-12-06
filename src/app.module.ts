import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MailModule } from '@nestjs/mail';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ApiDocsModule } from './api-docs/api-docs.module';
import { AccessTokenModule } from './access-token/access-token.module';
import { AppointmentModule } from './appointment/appointment.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { SafeExceptionFilter, TOO_MANY_REQUESTS } from './common/filters/safe-exception.filter';
import { validateEnv } from './config/env.validation';
import { ObserveModule, observeOptions } from './config/observe';
import { CategoryModule } from './category/category.module';
import { CustomerModule } from './customer/customer.module';
import { DatabaseModule } from './db/database.module';
import { DefaultShiftModule } from './default-shift/default-shift.module';
import { HealthModule } from './health/health.module';
import { mailOptions } from './mail/mail.config';
import { NotificationModule } from './notification/notification.module';
import { ServiceModule } from './service/service.module';
import { SpecialtyModule } from './specialty/specialty.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    // Observe first: global modules shut down in reverse order, so it still sends what the others report
    ObserveModule.forRootAsync({ inject: [ConfigService], useFactory: observeOptions }),
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Default limit for every route: 100 requests per minute per IP
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
      errorMessage: TOO_MANY_REQUESTS,
    }),
    // Events inside the app (e.g. appointment changes that create notifications)
    EventEmitterModule.forRoot(),
    // Scheduled jobs (e.g. the automatic start of confirmed appointments, RN40)
    ScheduleModule.forRoot(),
    // Transactional e-mail over SMTP (first access and password reset), global
    MailModule.forRootAsync({ inject: [ConfigService], useFactory: mailOptions }),
    DatabaseModule,
    // Global: the audit trail is written by AuthService and by the @Audit interceptor
    AuditModule,
    HealthModule,
    AccessTokenModule,
    UserModule,
    AuthModule,
    CustomerModule,
    CategoryModule,
    SpecialtyModule,
    DefaultShiftModule,
    ServiceModule,
    AppointmentModule,
    NotificationModule,
    BillingModule,
    // Login da documentação interativa (/docs/login)
    ApiDocsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Keeps query values (hashes, e-mails) out of the logs
    { provide: APP_FILTER, useClass: SafeExceptionFilter },
  ],
})
export class AppModule {}
