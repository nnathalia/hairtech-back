import { Module } from '@nestjs/common';
import { DefaultShiftController } from './default-shift.controller';
import { DefaultShiftService } from './default-shift.service';

/** Default shifts of the work schedules. Exported for UserModule (professional registration). */
@Module({
  controllers: [DefaultShiftController],
  providers: [DefaultShiftService],
  exports: [DefaultShiftService],
})
export class DefaultShiftModule {}
