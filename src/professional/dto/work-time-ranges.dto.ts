import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDefined, IsIn, IsObject, ValidateNested } from 'class-validator';
import { IsTimeOfDay } from '../../common/validators/date-time';
import { WEEK_DAYS, type WeekDay } from '../../common/week-days';

export const MAX_TIME_RANGES = 10;

const TIME_MESSAGE = 'Horário inválido. Use o formato HH:MM (24 horas)';

export class WorkTimeRangeInputDto {
  @ApiProperty({ example: '08:00', description: 'Início da faixa, HH:MM (24 horas)' })
  @IsTimeOfDay(TIME_MESSAGE)
  startTime: string;

  @ApiProperty({
    example: '12:00',
    description: 'Fim da faixa, HH:MM (24 horas). Precisa ser depois do início.',
  })
  @IsTimeOfDay(TIME_MESSAGE)
  endTime: string;
}

/**
 * The time ranges of one work day (RN23/RN24). They replace the current ones; an empty list
 * makes the day follow the default shift again. The end after the start and the overlaps are
 * checked in ProfessionalService.
 */
export class SetWorkTimeRangesDto {
  @ApiProperty({
    type: [WorkTimeRangeInputDto],
    example: [
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ],
    description:
      `Faixas de horário do dia (no máximo ${MAX_TIME_RANGES}), sem sobreposição: uma faixa pode ` +
      'começar exatamente quando a anterior termina. Substituem as faixas atuais. Envie uma lista ' +
      'vazia para o dia voltar a seguir o turno padrão.',
  })
  @IsDefined({ message: 'Informe as faixas de horário (timeRanges)' })
  @IsArray({ message: 'As faixas de horário devem ser uma lista' })
  @ArrayMaxSize(MAX_TIME_RANGES, {
    message: `Informe no máximo ${MAX_TIME_RANGES} faixas de horário por dia`,
  })
  @IsObject({ each: true, message: 'Cada faixa de horário deve ter startTime e endTime' })
  @ValidateNested({ each: true })
  @Type(() => WorkTimeRangeInputDto)
  timeRanges: WorkTimeRangeInputDto[];
}

/** The :dayOfWeek route param (MONDAY ... SUNDAY). */
export class WorkDayParamDto {
  @ApiProperty({ enum: WEEK_DAYS, example: 'MONDAY' })
  @IsIn(WEEK_DAYS, { message: `O dia deve ser um destes: ${WEEK_DAYS.join(', ')}` })
  dayOfWeek: WeekDay;
}
