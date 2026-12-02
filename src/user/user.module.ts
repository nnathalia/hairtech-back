import { Module } from '@nestjs/common';
import { AccessTokenModule } from '../access-token/access-token.module';
import { ProfessionalModule } from '../professional/professional.module';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [AccessTokenModule, ProfessionalModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
