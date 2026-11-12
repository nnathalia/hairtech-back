import { ApiProperty, ApiPropertyOptional, type ApiPropertyOptions } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export const MAX_SPECIALTIES = 50;

const SPECIALTY_IDS_DOC: ApiPropertyOptions = {
  type: [String],
  format: 'uuid',
  example: ['9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f', '3d678f3a-906f-47a8-af17-f44609d4e025'],
  description: 'IDs das especialidades do profissional (pelo menos uma, sem repetir)',
};

const WORK_DAYS_DOC: ApiPropertyOptions = {
  type: [Number],
  example: [1, 2, 3, 4, 5, 6],
  description:
    'Dias da semana em que o profissional pode atender (pelo menos um, sem repetir): ' +
    '0 = domingo, 1 = segunda ... 6 = sábado',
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
    const dayMessage = 'Cada dia de atendimento deve ser um número de 0 (domingo) a 6 (sábado)';
    IsInt({ each: true, message: dayMessage })(target, key);
    Min(0, { each: true, message: dayMessage })(target, key);
    Max(6, { each: true, message: dayMessage })(target, key);
  };
}

/** Professional data sent with POST /users when role is PROFESSIONAL. */
export class CreateProfessionalDto {
  @ApiProperty(SPECIALTY_IDS_DOC)
  @IsSpecialtyIds()
  specialtyIds: string[];

  @ApiProperty(WORK_DAYS_DOC)
  @IsWorkDays()
  workDays: number[];
}

/**
 * Professional data sent with PATCH /users/:id. Each list sent replaces the current one;
 * at least one of them must be sent (checked in UserService.update).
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
    description: `${WORK_DAYS_DOC.description}. Substitui a lista atual.`,
  })
  @IsOptional()
  @IsWorkDays()
  workDays?: number[];
}
