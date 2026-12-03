import { ApiProperty } from '@nestjs/swagger';
import type { AppointmentStatus } from '../../db/schema';

class ScheduleConflictNameDto {
  @ApiProperty({ example: 'Mariana Costa' })
  name: string;
}

/**
 * A future appointment that would be left outside the professional's hours by a change to the
 * work days, the professional's time ranges or the default shift (RN29).
 */
export class ScheduleConflictAppointmentDto {
  @ApiProperty({ example: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f' })
  id: string;

  @ApiProperty({ example: '2026-12-07' })
  date: string;

  @ApiProperty({ example: '12:30', description: 'HH:MM' })
  startTime: string;

  @ApiProperty({
    enum: ['SCHEDULED', 'CONFIRMED'] satisfies AppointmentStatus[],
    example: 'CONFIRMED',
  })
  status: AppointmentStatus;

  @ApiProperty({ type: ScheduleConflictNameDto, description: 'Cliente do agendamento' })
  customer: ScheduleConflictNameDto;

  @ApiProperty({
    type: ScheduleConflictNameDto,
    description: 'Serviço agendado',
    example: { name: 'Coloração completa' },
  })
  service: ScheduleConflictNameDto;

  @ApiProperty({
    type: ScheduleConflictNameDto,
    description: 'Profissional do agendamento (o turno padrão vale para vários)',
    example: { name: 'Kenji Kishimoto' },
  })
  professional: ScheduleConflictNameDto;
}

/**
 * 409 body when a change to the hours would leave future appointments outside them (RF16-NF03,
 * RF17-NF05, RF18-NF06): the message says how many and the first one, and "appointments" lists
 * all of them, by date and time, so the screen can show what to reschedule or cancel first.
 */
export class ScheduleConflictResponseDto {
  @ApiProperty({
    example:
      'Existem 2 agendamentos futuros que ficariam fora da jornada do profissional (o primeiro ' +
      'em 07/12/2026 às 12:30). Remarque ou cancele antes de alterar a jornada.',
  })
  message: string;

  @ApiProperty({ example: 'Conflict' })
  error: string;

  @ApiProperty({ example: 409 })
  statusCode: number;

  @ApiProperty({ type: [ScheduleConflictAppointmentDto] })
  appointments: ScheduleConflictAppointmentDto[];
}
