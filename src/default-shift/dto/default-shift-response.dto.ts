import { ApiProperty } from '@nestjs/swagger';
import type { DefaultShift } from '../../db/schema';

/** Postgres returns "08:00:00"; the API uses "08:00". */
export const toHHMM = (time: string): string => time.slice(0, 5);

export class DefaultShiftResponseDto {
  @ApiProperty({ example: '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c' })
  id: string;

  @ApiProperty({ example: 'Integral' })
  name: string;

  @ApiProperty({ example: '08:00', description: 'Início, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '18:00', description: 'Fim, HH:MM' })
  endTime: string;
}

export function toDefaultShiftResponse(shift: DefaultShift): DefaultShiftResponseDto {
  return {
    id: shift.id,
    name: shift.name,
    startTime: toHHMM(shift.startTime),
    endTime: toHHMM(shift.endTime),
  };
}
