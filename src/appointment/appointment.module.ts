import { Module } from '@nestjs/common';
import { AppointmentController } from './appointment.controller';
import { AppointmentScheduler } from './appointment.scheduler';
import { AppointmentService } from './appointment.service';

@Module({
  controllers: [AppointmentController],
  providers: [AppointmentService, AppointmentScheduler],
})
export class AppointmentModule {}
