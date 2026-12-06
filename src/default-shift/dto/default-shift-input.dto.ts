import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsObject,
  ValidateNested,
} from 'class-validator';
import {
  MAX_TIME_RANGES,
  WorkTimeRangeInputDto,
} from '../../professional/dto/work-time-ranges.dto';

/**
 * The salon's default shift (RF18): one or more ranges, which replace the current ones. The end
 * after the start and the overlaps are checked in DefaultShiftService.
 */
export class SetDefaultShiftDto {
  @ApiProperty({
    type: [WorkTimeRangeInputDto],
    example: [
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ],
    description:
      `Faixas de horário do turno padrão (de 1 a ${MAX_TIME_RANGES}), sem sobreposição: uma faixa ` +
      'pode começar exatamente quando a anterior termina. Use mais de uma faixa para representar ' +
      'o almoço. Substituem as faixas atuais.',
  })
  @IsDefined({ message: 'Informe as faixas de horário' })
  @IsArray({ message: 'As faixas de horário devem ser uma lista' })
  @ArrayMinSize(1, { message: 'Informe ao menos uma faixa de horário' })
  @ArrayMaxSize(MAX_TIME_RANGES, {
    message: `Informe no máximo ${MAX_TIME_RANGES} faixas de horário`,
  })
  @IsObject({
    each: true,
    message: 'Cada faixa de horário deve ter um horário de início e um de fim',
  })
  @ValidateNested({ each: true })
  @Type(() => WorkTimeRangeInputDto)
  timeRanges: WorkTimeRangeInputDto[];
}
