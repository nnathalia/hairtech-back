import { ApiProperty } from '@nestjs/swagger';
import { AppointmentListResponseDto } from '../../appointment/dto/appointment-response.dto';

export class CustomerHistorySummaryDto {
  @ApiProperty({ example: 12, description: 'Total de atendimentos concluídos do cliente' })
  total: number;

  @ApiProperty({
    example: 1340.5,
    description: 'Soma dos valores dos atendimentos concluídos (preço copiado no agendamento)',
  })
  totalValue: number;
}

/** RF11: the history page plus the totals of the whole history (not only of the page). */
export class CustomerHistoryResponseDto extends AppointmentListResponseDto {
  @ApiProperty({ type: CustomerHistorySummaryDto })
  summary: CustomerHistorySummaryDto;
}
