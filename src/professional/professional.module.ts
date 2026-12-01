import { Module } from '@nestjs/common';
import { ProfessionalService } from './professional.service';
import { WorkScheduleController } from './work-schedule.controller';

/**
 * Professional profile (specialties and work schedule). UserModule uses it to create and edit
 * professionals; the professional edits their own time ranges in WorkScheduleController.
 */
@Module({
  controllers: [WorkScheduleController],
  providers: [ProfessionalService],
  exports: [ProfessionalService],
})
export class ProfessionalModule {}
