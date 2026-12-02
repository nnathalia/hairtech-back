import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { trimString } from '../../common/transforms';
import { IsCalendarDate, IsTimeOfDay } from '../../common/validators/date-time';
import { appointmentStatusEnum } from '../../db/schema';
import type { AppointmentStatus } from '../../db/schema';

export const NOTES_MAX_LENGTH = 1000;

const IsCustomerId = () => IsUUID('all', { message: 'O cliente deve ser um ID (UUID) válido' });
const IsServiceId = () => IsUUID('all', { message: 'O serviço deve ser um ID (UUID) válido' });
const IsProfessionalId = () =>
  IsUUID('all', { message: 'O profissional deve ser um ID (UUID) válido' });
const IsAppointmentDate = () => IsCalendarDate('Data inválida. Use o formato AAAA-MM-DD');
const IsStartTime = () => IsTimeOfDay('Horário inválido. Use o formato HH:MM (24 horas)');

function IsNotes(): PropertyDecorator {
  return (target, key) => {
    IsOptional()(target, key);
    Transform(trimString)(target, key);
    IsString({ message: 'As observações devem ser um texto' })(target, key);
    MaxLength(NOTES_MAX_LENGTH, {
      message: `As observações devem ter no máximo ${NOTES_MAX_LENGTH} caracteres`,
    })(target, key);
  };
}

const DOC = {
  customerId: { format: 'uuid', example: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74' },
  serviceId: {
    format: 'uuid',
    example: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f',
    description: 'Serviço ativo. A duração e o valor do agendamento são copiados dele.',
  },
  professionalId: {
    format: 'uuid',
    example: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c',
    description:
      'ID do perfil profissional (professional.id). O profissional precisa estar ativo, ter a ' +
      'especialidade exigida pelo serviço e atender no dia da semana.',
  },
  date: { example: '2026-11-20', description: 'AAAA-MM-DD. Não pode ser no passado.' },
  startTime: {
    example: '14:30',
    description: 'HH:MM, 24 horas. Não pode conflitar com outro agendamento do profissional.',
  },
  notes: {
    example: 'Cliente prefere a franja mais curta.',
    maxLength: NOTES_MAX_LENGTH,
    nullable: true,
    type: String,
  },
};

export class CreateAppointmentDto {
  @ApiProperty(DOC.customerId)
  @IsCustomerId()
  customerId: string;

  @ApiProperty(DOC.serviceId)
  @IsServiceId()
  serviceId: string;

  @ApiProperty(DOC.professionalId)
  @IsProfessionalId()
  professionalId: string;

  @ApiProperty(DOC.date)
  @IsAppointmentDate()
  date: string;

  @ApiProperty(DOC.startTime)
  @IsStartTime()
  startTime: string;

  @ApiPropertyOptional(DOC.notes)
  @IsNotes()
  notes?: string | null;
}

/**
 * Every field is optional, but at least one must be sent (checked in AppointmentService.update).
 * Changing the service copies the new service's duration and price. Notes accept null to clear.
 */
export class UpdateAppointmentDto {
  @ApiPropertyOptional(DOC.customerId)
  @IsOptional()
  @IsCustomerId()
  customerId?: string;

  @ApiPropertyOptional(DOC.serviceId)
  @IsOptional()
  @IsServiceId()
  serviceId?: string;

  @ApiPropertyOptional(DOC.professionalId)
  @IsOptional()
  @IsProfessionalId()
  professionalId?: string;

  @ApiPropertyOptional(DOC.date)
  @IsOptional()
  @IsAppointmentDate()
  date?: string;

  @ApiPropertyOptional(DOC.startTime)
  @IsOptional()
  @IsStartTime()
  startTime?: string;

  @ApiPropertyOptional({ ...DOC.notes, description: 'Envie null para apagar.' })
  @IsNotes()
  notes?: string | null;
}

export class UpdateAppointmentStatusDto {
  @ApiProperty({
    enum: appointmentStatusEnum.enumValues,
    example: 'CONFIRMED',
    description:
      'Novo status. Profissionais só podem usar IN_PROGRESS, COMPLETED e NO_SHOW, nos próprios ' +
      'agendamentos. IN_PROGRESS manual só no dia do agendamento.',
  })
  @IsIn(appointmentStatusEnum.enumValues, { message: 'Status inválido' })
  status: AppointmentStatus;
}

export { IsAppointmentDate, IsCustomerId, IsProfessionalId, IsServiceId };
