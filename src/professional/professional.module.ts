import { Module } from '@nestjs/common';
import { ProfessionalController } from './professional.controller';
import { ProfessionalService } from './professional.service';
import { WorkScheduleController } from './work-schedule.controller';

/**
 * Professional profile (specialties and work schedule). UserModule uses it to create and edit
 * professionals; the professional edits their own time ranges in WorkScheduleController; the
 * team lists the professionals to book with in ProfessionalController.
 */
@Module({
  controllers: [WorkScheduleController, ProfessionalController],
  providers: [ProfessionalService],
  exports: [ProfessionalService],
})
export class ProfessionalModule {}
