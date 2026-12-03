import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import type { Customer } from '../../db/schema';

/** Visits of a customer: their COMPLETED appointments, the same ones as the history (RN08). */
export interface CustomerVisitStats {
  visits: number;
  lastVisit: string | null;
}

export const NO_VISITS: CustomerVisitStats = { visits: 0, lastVisit: null };

export class CustomerResponseDto {
  @ApiProperty({ example: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74' })
  id: string;

  @ApiProperty({ example: 'Mariana Costa' })
  name: string;

  @ApiProperty({ example: '11987654321', description: 'Só dígitos: DDD + número' })
  phone: string;

  @ApiProperty({ example: '1990-05-17', nullable: true, type: String })
  birthDate: string | null;

  @ApiProperty({ example: 'Prefere atendimento pela manhã.', nullable: true, type: String })
  notes: string | null;

  @ApiProperty({
    example: '2026-02-10T13:25:00.000Z',
    description:
      'Data e hora do cadastro (ISO 8601, UTC), para o "Cliente desde". Clientes cadastrados ' +
      'antes deste campo existir trazem a data do primeiro agendamento.',
  })
  createdAt: Date;

  @ApiProperty({
    example: 4,
    description:
      'Quantidade de visitas: agendamentos com status Concluído (os mesmos do histórico)',
  })
  visits: number;

  @ApiProperty({
    example: '2026-11-20',
    nullable: true,
    type: String,
    description: 'Data (YYYY-MM-DD) da última visita concluída. null se nunca concluiu uma',
  })
  lastVisit: string | null;
}

export class CustomerListResponseDto {
  @ApiProperty({ type: [CustomerResponseDto] })
  data: CustomerResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export function toCustomerResponse(
  customer: Customer,
  stats: CustomerVisitStats = NO_VISITS,
): CustomerResponseDto {
  const { id, name, phone, birthDate, notes, createdAt } = customer;
  return { id, name, phone, birthDate, notes, createdAt, ...stats };
}
