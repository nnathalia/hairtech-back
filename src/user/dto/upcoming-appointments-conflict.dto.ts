import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { AppointmentStatus } from '../../db/schema';

class UpcomingAppointmentNameDto {
  @ApiProperty({ example: 'Mariana Costa' })
  name: string;
}

/** An upcoming appointment that keeps a professional from being deactivated (RN38). */
export class UpcomingAppointmentDto {
  @ApiProperty({ example: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f' })
  id: string;

  @ApiProperty({ example: '2026-12-07' })
  date: string;

  @ApiProperty({ example: '14:30', description: 'HH:MM' })
  startTime: string;

  @ApiProperty({
    enum: ['SCHEDULED', 'CONFIRMED', 'IN_PROGRESS'] satisfies AppointmentStatus[],
    example: 'SCHEDULED',
  })
  status: AppointmentStatus;

  @ApiProperty({ type: UpcomingAppointmentNameDto, description: 'Cliente do agendamento' })
  customer: UpcomingAppointmentNameDto;

  @ApiProperty({
    type: UpcomingAppointmentNameDto,
    description: 'Serviço agendado',
    example: { name: 'Corte Feminino' },
  })
  service: UpcomingAppointmentNameDto;
}

/**
 * 409 body of PATCH /users/:id. Every conflict has message, error and statusCode; only the
 * deactivation of a professional with upcoming appointments also brings "appointments".
 */
export class UserConflictResponseDto {
  @ApiProperty({
    example:
      'Este profissional tem 2 agendamentos futuros (Agendado, Confirmado ou Em andamento) e ' +
      'não pode ser inativado. Cancele ou transfira esses agendamentos antes.',
  })
  message: string;

  @ApiProperty({ example: 'Conflict' })
  error: string;

  @ApiProperty({ example: 409 })
  statusCode: number;

  @ApiPropertyOptional({
    type: [UpcomingAppointmentDto],
    description:
      'Só quando o profissional tem agendamentos futuros: todos eles, em ordem de data e ' +
      'horário, para a tela mostrar o que precisa ser cancelado ou transferido',
  })
  appointments?: UpcomingAppointmentDto[];
}
