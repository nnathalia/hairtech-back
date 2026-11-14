import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { appointmentStatusEnum } from '../../db/schema';
import type { AppointmentStatus } from '../../db/schema';
import {
  IsAppointmentDate,
  IsCustomerId,
  IsProfessionalId,
  IsServiceId,
} from './appointment-input.dto';

export class ListAppointmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: '2026-11-20', description: 'Só os agendamentos deste dia' })
  @IsOptional()
  @IsAppointmentDate()
  date?: string;

  @ApiPropertyOptional({ example: '2026-11-01', description: 'A partir deste dia (inclusive)' })
  @IsOptional()
  @IsAppointmentDate()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2026-11-30', description: 'Até este dia (inclusive)' })
  @IsOptional()
  @IsAppointmentDate()
  dateTo?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só deste profissional. Para profissionais, é sempre o próprio.',
  })
  @IsOptional()
  @IsProfessionalId()
  professionalId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Só deste cliente' })
  @IsOptional()
  @IsCustomerId()
  customerId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Só deste serviço' })
  @IsOptional()
  @IsServiceId()
  serviceId?: string;

  @ApiPropertyOptional({
    enum: appointmentStatusEnum.enumValues,
    description: 'Só com este status',
  })
  @IsOptional()
  @IsIn(appointmentStatusEnum.enumValues, { message: 'Status inválido' })
  status?: AppointmentStatus;
}
