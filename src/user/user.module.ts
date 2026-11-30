import { Module } from '@nestjs/common';
import { AccessTokenModule } from '../access-token/access-token.module';
import { DefaultShiftModule } from '../default-shift/default-shift.module';
import { ProfessionalModule } from '../professional/professional.module';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [AccessTokenModule, ProfessionalModule, DefaultShiftModule],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
