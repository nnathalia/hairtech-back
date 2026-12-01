import { ApiProperty, ApiPropertyOptional, type ApiPropertyOptions } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { WEEK_DAYS, type WeekDay } from '../../common/week-days';

export const MAX_SPECIALTIES = 50;

const SPECIALTY_IDS_DOC: ApiPropertyOptions = {
  type: [String],
  format: 'uuid',
  example: ['9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f', '3d678f3a-906f-47a8-af17-f44609d4e025'],
  description: 'IDs das especialidades do profissional (pelo menos uma, sem repetir)',
};

const WORK_DAYS_DOC: ApiPropertyOptions = {
  enum: WEEK_DAYS,
  isArray: true,
  example: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  description:
    'Dias da semana em que o profissional atende (pelo menos um, sem repetir). Cada dia ' +
    'vira um dia da jornada de trabalho, com o horário do turno padrão.',
};

const DEFAULT_SHIFT_ID_DOC: ApiPropertyOptions = {
  format: 'uuid',
  example: '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c',
  description: 'ID do turno padrão usado nos dias da jornada (veja GET /default-shifts)',
};

/** Rules shared by create (both lists required) and update (each list optional). */
function IsSpecialtyIds(): PropertyDecorator {
  return (target, key) => {
    IsArray({ message: 'As especialidades devem ser uma lista de IDs' })(target, key);
    ArrayMinSize(1, { message: 'Selecione ao menos uma especialidade' })(target, key);
    ArrayMaxSize(MAX_SPECIALTIES, {
      message: `Selecione no máximo ${MAX_SPECIALTIES} especialidades`,
    })(target, key);
    ArrayUnique({ message: 'Há especialidades repetidas' })(target, key);
    IsUUID('all', {
      each: true,
      message: 'Cada especialidade deve ser um ID (UUID) válido',
    })(target, key);
  };
}

function IsWorkDays(): PropertyDecorator {
  return (target, key) => {
    IsArray({ message: 'Os dias de atendimento devem ser uma lista' })(target, key);
    ArrayMinSize(1, { message: 'Selecione ao menos um dia de atendimento' })(target, key);
    ArrayUnique({ message: 'Há dias de atendimento repetidos' })(target, key);
    IsIn(WEEK_DAYS, {
      each: true,
      message: `Cada dia de atendimento deve ser um destes: ${WEEK_DAYS.join(', ')}`,
    })(target, key);
  };
}

function IsDefaultShiftId(): PropertyDecorator {
  return IsUUID('all', { message: 'O turno padrão deve ser um ID (UUID) válido' });
}

/** Professional data sent with POST /users when role is PROFESSIONAL. */
export class CreateProfessionalDto {
  @ApiProperty(SPECIALTY_IDS_DOC)
  @IsSpecialtyIds()
  specialtyIds: string[];

  @ApiProperty(WORK_DAYS_DOC)
  @IsWorkDays()
  workDays: WeekDay[];

  @ApiProperty(DEFAULT_SHIFT_ID_DOC)
  @IsDefaultShiftId()
  defaultShiftId: string;
}

/**
 * Professional data sent with PATCH /users/:id. Each list sent replaces the current one;
 * at least one field must be sent (checked in UserService.update).
 */
export class UpdateProfessionalDto {
  @ApiPropertyOptional({
    ...SPECIALTY_IDS_DOC,
    description: `${SPECIALTY_IDS_DOC.description}. Substitui a lista atual.`,
  })
  @IsOptional()
  @IsSpecialtyIds()
  specialtyIds?: string[];

  @ApiPropertyOptional({
    ...WORK_DAYS_DOC,
    description:
      'Substitui a lista atual (pelo menos um dia, sem repetir). Dias novos entram com o turno ' +
      'padrão; dias que continuam mantêm o horário que já tinham; dias retirados saem da jornada.',
  })
  @IsOptional()
  @IsWorkDays()
  workDays?: WeekDay[];

  @ApiPropertyOptional({
    ...DEFAULT_SHIFT_ID_DOC,
    description:
      'Troca o turno padrão de todos os dias. Dias em que o profissional cadastrou faixas de ' +
      'horário continuam usando as faixas. Obrigatório quando workDays traz um dia novo e ' +
      'nenhum dos dias atuais continua na lista.',
  })
  @IsOptional()
  @IsDefaultShiftId()
  defaultShiftId?: string;
}
