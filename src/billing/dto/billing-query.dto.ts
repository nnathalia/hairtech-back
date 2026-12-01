import { ApiProperty } from '@nestjs/swagger';
import { IsCalendarDate } from '../../common/validators/date-time';

/** The period to bill: both days included, in the salon's time zone. */
export class BillingQueryDto {
  @ApiProperty({ example: '2026-05-01', description: 'Primeiro dia do período (inclusive)' })
  @IsCalendarDate('Data inicial inválida. Use o formato AAAA-MM-DD')
  dateFrom: string;

  @ApiProperty({ example: '2026-05-31', description: 'Último dia do período (inclusive)' })
  @IsCalendarDate('Data final inválida. Use o formato AAAA-MM-DD')
  dateTo: string;
}
