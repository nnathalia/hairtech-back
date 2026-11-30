import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppointmentService } from './appointment.service';

/**
 * RN40: every minute, confirmed appointments whose start time has arrived move to In progress,
 * with no action from anyone. A failure is logged and the next run tries again.
 */
@Injectable()
export class AppointmentScheduler {
  private readonly logger = new Logger(AppointmentScheduler.name);

  constructor(private readonly appointmentService: AppointmentService) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'start-due-appointments' })
  async startDueAppointments(): Promise<void> {
    try {
      const started = await this.appointmentService.startDue();
      if (started > 0) {
        this.logger.log(
          `${started} ${started === 1 ? 'agendamento passou' : 'agendamentos passaram'} para Em andamento`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Não foi possível iniciar os agendamentos confirmados',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
