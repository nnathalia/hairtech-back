import { ApiProperty } from '@nestjs/swagger';
import type { TimeRange } from '../../appointment/work-hours';

/** Postgres returns "08:00:00"; the API uses "08:00". */
export const toHHMM = (time: string): string => time.slice(0, 5);

export class DefaultShiftRangeDto {
  @ApiProperty({ example: '08:00', description: 'Início da faixa, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '12:00', description: 'Fim da faixa, HH:MM' })
  endTime: string;
}

export class DefaultShiftResponseDto {
  @ApiProperty({
    type: [DefaultShiftRangeDto],
    example: [
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ],
    description:
      'Faixas do turno padrão, em ordem. Lista vazia enquanto o turno não foi configurado.',
  })
  timeRanges: DefaultShiftRangeDto[];
}

/** Ranges as the API shows them: HH:MM, in the given order. */
export function toRangeDtos(ranges: readonly TimeRange[]): DefaultShiftRangeDto[] {
  return ranges.map((range) => ({ startTime: toHHMM(range.start), endTime: toHHMM(range.end) }));
}
