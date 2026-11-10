import { ApiProperty } from '@nestjs/swagger';
import type { Customer } from '../../db/schema';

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
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 42, description: 'Total de clientes encontrados' })
  total: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

export class CustomerListResponseDto {
  @ApiProperty({ type: [CustomerResponseDto] })
  data: CustomerResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export function toCustomerResponse(customer: Customer): CustomerResponseDto {
  const { id, name, phone, birthDate, notes } = customer;
  return { id, name, phone, birthDate, notes };
}
