import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { appointmentStatusEnum } from '../../db/schema';
import type { AppointmentStatus } from '../../db/schema';

class AppointmentCustomerDto {
  @ApiProperty({ example: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74' })
  id: string;

  @ApiProperty({ example: 'Mariana Costa' })
  name: string;

  @ApiProperty({ example: '11987654321' })
  phone: string;
}

class AppointmentServiceDto {
  @ApiProperty({ example: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f' })
  id: string;

  @ApiProperty({ example: 'Corte Feminino' })
  name: string;
}

class AppointmentProfessionalDto {
  @ApiProperty({ example: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c', description: 'professional.id' })
  id: string;

  @ApiProperty({ example: 'Ana Souza', description: 'Nome do usuário profissional' })
  name: string;
}

export class AppointmentResponseDto {
  @ApiProperty({ example: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f' })
  id: string;

  @ApiProperty({ type: AppointmentCustomerDto })
  customer: AppointmentCustomerDto;

  @ApiProperty({ type: AppointmentServiceDto })
  service: AppointmentServiceDto;

  @ApiProperty({ type: AppointmentProfessionalDto })
  professional: AppointmentProfessionalDto;

  @ApiProperty({ example: '2026-11-20' })
  date: string;

  @ApiProperty({ example: '14:30', description: 'HH:MM' })
  startTime: string;

  @ApiProperty({ example: '15:15', description: 'HH:MM, calculado: início + duração' })
  endTime: string;

  @ApiProperty({ example: 45, description: 'Copiada do serviço no agendamento' })
  durationMinutes: number;

  @ApiProperty({ example: 80, description: 'Copiado do serviço no agendamento' })
  price: number;

  @ApiProperty({ enum: appointmentStatusEnum.enumValues, example: 'SCHEDULED' })
  status: AppointmentStatus;

  @ApiProperty({ example: 'Cliente prefere a franja mais curta.', nullable: true, type: String })
  notes: string | null;
}

export class AppointmentListResponseDto {
  @ApiProperty({ type: [AppointmentResponseDto] })
  data: AppointmentResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
