import { ApiProperty } from '@nestjs/swagger';

export class BillingPeriodDto {
  @ApiProperty({ example: '2026-05-01' })
  dateFrom: string;

  @ApiProperty({ example: '2026-05-31' })
  dateTo: string;
}

export class BillingSummaryDto {
  @ApiProperty({ example: 18430, description: 'Soma dos valores dos agendamentos concluídos' })
  total: number;

  @ApiProperty({ example: 161, description: 'Agendamentos concluídos' })
  completed: number;

  @ApiProperty({ example: 114.47, description: 'total ÷ concluídos (0 sem atendimentos)' })
  averageTicket: number;

  @ApiProperty({ example: 9, description: 'Agendamentos cancelados no período' })
  canceled: number;

  @ApiProperty({
    example: 170,
    description: 'Todos os agendamentos do período, de qualquer status',
  })
  appointments: number;

  @ApiProperty({ example: 5.3, description: 'cancelados ÷ agendamentos do período, em %' })
  cancellationRate: number;
}

export class BillingComparisonDto {
  @ApiProperty({ type: BillingPeriodDto, description: 'Período usado na comparação' })
  period: BillingPeriodDto;

  @ApiProperty({
    example: 12.4,
    nullable: true,
    type: Number,
    description:
      'Variação do faturamento em %; null quando o período anterior não teve faturamento',
  })
  totalChange: number | null;

  @ApiProperty({
    example: 19,
    description: 'Diferença de atendimentos concluídos (pode ser negativa)',
  })
  completedChange: number;

  @ApiProperty({
    example: -0.9,
    nullable: true,
    type: Number,
    description:
      'Variação do ticket médio em %; null quando o período anterior não teve atendimentos',
  })
  averageTicketChange: number | null;
}

export class BillingWeekDto {
  @ApiProperty({ example: 'Sem 1' })
  label: string;

  @ApiProperty({ example: '2026-05-01' })
  dateFrom: string;

  @ApiProperty({ example: '2026-05-07' })
  dateTo: string;

  @ApiProperty({ example: 3120 })
  total: number;

  @ApiProperty({ example: 27 })
  completed: number;

  @ApiProperty({ example: false, description: 'A semana de maior faturamento (só uma)' })
  best: boolean;
}

export class BillingGroupDto {
  @ApiProperty({ example: 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04' })
  id: string;

  @ApiProperty({ example: 'Coloração completa' })
  name: string;

  @ApiProperty({ example: 28, description: 'Atendimentos concluídos' })
  completed: number;

  @ApiProperty({ example: 6160 })
  total: number;

  @ApiProperty({ example: 33.4, description: 'Participação no faturamento do período, em %' })
  share: number;
}

export class BillingResponseDto {
  @ApiProperty({ type: BillingPeriodDto })
  period: BillingPeriodDto;

  @ApiProperty({ type: BillingSummaryDto })
  summary: BillingSummaryDto;

  @ApiProperty({ type: BillingComparisonDto })
  comparison: BillingComparisonDto;

  @ApiProperty({
    type: [BillingWeekDto],
    description: 'Blocos de 7 dias a partir do início do período',
  })
  weeks: BillingWeekDto[];

  @ApiProperty({ type: [BillingGroupDto], description: 'Do maior para o menor faturamento' })
  byService: BillingGroupDto[];

  @ApiProperty({ type: [BillingGroupDto], description: 'Do maior para o menor faturamento' })
  byProfessional: BillingGroupDto[];

  @ApiProperty({ type: [BillingGroupDto], description: 'Do maior para o menor faturamento' })
  byCategory: BillingGroupDto[];
}

/** What the PDF report adds to the query (RN45). Not returned as JSON. */
export interface BillingReport extends BillingResponseDto {
  /** Salon date and time of the issue: "2026-06-01" and "09:14" */
  issuedAt: { date: string; time: string };
  issuedBy: { id: string; name: string };
}
