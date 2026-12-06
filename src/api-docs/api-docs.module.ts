import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApiDocsController } from './api-docs.controller';

/** Login da documentação interativa da API (/docs/login e /docs/logout). */
@Module({
  imports: [AuthModule],
  controllers: [ApiDocsController],
})
export class ApiDocsModule {}
