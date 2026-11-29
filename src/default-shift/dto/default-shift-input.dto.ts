import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  CATALOG_NAME_DESCRIPTION,
  CATALOG_NAME_MIN_LENGTH,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';
import { IsTimeOfDay } from '../../common/validators/date-time';

export const DEFAULT_SHIFT_NAME_MAX_LENGTH = 80;

const TIME_MESSAGE = 'Horário inválido. Use o formato HH:MM (24 horas)';

const DOC = {
  name: {
    minLength: CATALOG_NAME_MIN_LENGTH,
    maxLength: DEFAULT_SHIFT_NAME_MAX_LENGTH,
    description:
      `${CATALOG_NAME_DESCRIPTION} Único: maiúsculas e acentos não diferenciam ` +
      '("Manhã" e "manha" são o mesmo nome).',
  },
  startTime: { example: '08:00', description: 'Início do turno, HH:MM (24 horas)' },
  endTime: {
    example: '18:00',
    description: 'Fim do turno, HH:MM (24 horas). Precisa ser depois do início.',
  },
};

/** The end must be after the start: checked in DefaultShiftService (also with saved values). */
export class CreateDefaultShiftDto {
  @ApiProperty({ example: 'Integral', ...DOC.name })
  @IsCatalogName(DEFAULT_SHIFT_NAME_MAX_LENGTH)
  name: string;

  @ApiProperty(DOC.startTime)
  @IsTimeOfDay(TIME_MESSAGE)
  startTime: string;

  @ApiProperty(DOC.endTime)
  @IsTimeOfDay(TIME_MESSAGE)
  endTime: string;
}

/** Every field is optional, but at least one must be sent (checked in DefaultShiftService). */
export class UpdateDefaultShiftDto {
  @ApiPropertyOptional({ example: 'Manhã', ...DOC.name })
  @IsOptional()
  @IsCatalogName(DEFAULT_SHIFT_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ ...DOC.startTime, example: '07:00' })
  @IsOptional()
  @IsTimeOfDay(TIME_MESSAGE)
  startTime?: string;

  @ApiPropertyOptional({ ...DOC.endTime, example: '12:00' })
  @IsOptional()
  @IsTimeOfDay(TIME_MESSAGE)
  endTime?: string;
}
