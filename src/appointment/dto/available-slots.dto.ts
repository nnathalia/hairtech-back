import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { WorkTimeRangeDto } from '../../professional/dto/professional-response.dto';
import { IsAppointmentDate, IsProfessionalId, IsServiceId } from './appointment-input.dto';

/** GET /appointments/available-slots (RN37). */
export class AvailableSlotsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    example: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c',
    description:
      'ID do perfil profissional (professional.id). Obrigatório para administradores e ' +
      'recepcionistas; para profissionais, é sempre o próprio.',
  })
  @IsOptional()
  @IsProfessionalId()
  professionalId?: string;

  @ApiProperty({
    format: 'uuid',
    example: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f',
    description: 'Serviço ativo: a duração dele decide quais horários cabem nas faixas',
  })
  @IsServiceId()
  serviceId: string;

  @ApiProperty({ example: '2026-11-20', description: 'Dia, AAAA-MM-DD' })
  @IsAppointmentDate()
  date: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Ao remarcar, o ID do agendamento que está sendo editado: o horário que ele ocupa conta ' +
      'como livre',
  })
  @IsOptional()
  @IsUUID('all', { message: 'O agendamento deve ser um ID (UUID) válido' })
  ignoreAppointmentId?: string;
}

export class AvailableSlotDto {
  @ApiProperty({ example: '08:00', description: 'Início, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '09:00', description: 'Fim previsto (início + duração do serviço)' })
  endTime: string;

  @ApiProperty({
    example: true,
    description:
      'true quando o horário pode ser agendado; false quando conflita com outro agendamento ' +
      'ou já passou (deve aparecer como indisponível, RF19-NF04)',
  })
  available: boolean;
}

export class AvailableSlotsResponseDto {
  @ApiProperty({ example: '2026-11-20' })
  date: string;

  @ApiProperty({ example: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c' })
  professionalId: string;

  @ApiProperty({ example: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f' })
  serviceId: string;

  @ApiProperty({ example: 60, description: 'Duração do serviço, em minutos' })
  durationMinutes: number;

  @ApiProperty({
    example: true,
    description: 'false quando o profissional não atende neste dia da semana (slots vazio)',
  })
  workDay: boolean;

  @ApiProperty({
    type: [WorkTimeRangeDto],
    example: [
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ],
    description: 'Faixas de horário do profissional no dia (vazio quando não atende)',
  })
  timeRanges: WorkTimeRangeDto[];

  @ApiProperty({
    type: [AvailableSlotDto],
    example: [
      { startTime: '08:00', endTime: '09:00', available: true },
      { startTime: '08:30', endTime: '09:30', available: false },
      { startTime: '09:00', endTime: '10:00', available: true },
    ],
    description:
      'Todos os horários de início, de 30 em 30 minutos a partir do início de cada faixa, em ' +
      'que o serviço cabe inteiro na faixa. Os que conflitam com outro agendamento ou já ' +
      'passaram vêm com available: false.',
  })
  slots: AvailableSlotDto[];
}
