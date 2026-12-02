import { Module } from '@nestjs/common';
import { DefaultShiftController } from './default-shift.controller';
import { DefaultShiftService } from './default-shift.service';

/** The salon's default shift (settings), followed by work days without ranges of their own. */
@Module({
  controllers: [DefaultShiftController],
  providers: [DefaultShiftService],
})
export class DefaultShiftModule {}
