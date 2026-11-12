import { Module } from '@nestjs/common';
import { ProfessionalService } from './professional.service';

/** Professional profile (specialties and work days). Used by UserModule for now. */
@Module({
  providers: [ProfessionalService],
  exports: [ProfessionalService],
})
export class ProfessionalModule {}
