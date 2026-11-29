import { ApiProperty } from '@nestjs/swagger';
import { WEEK_DAYS, type WeekDay } from '../../common/week-days';

export class ProfessionalSpecialtyDto {
  @ApiProperty({ example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f' })
  id: string;

  @ApiProperty({ example: 'Colorista' })
  name: string;
}

export class WorkScheduleShiftDto {
  @ApiProperty({ example: '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c' })
  id: string;

  @ApiProperty({ example: 'Integral' })
  name: string;
}

/** One day of the work schedule, with the hours that apply to it. */
export class WorkScheduleDayDto {
  @ApiProperty({ enum: WEEK_DAYS, example: 'MONDAY', description: 'Código do dia (ISO 8601)' })
  dayOfWeek: WeekDay;

  @ApiProperty({ example: 'Segunda-feira', description: 'Nome do dia em pt-BR, para exibir' })
  dayName: string;

  @ApiProperty({ example: 'Seg', description: 'Nome curto do dia em pt-BR, para exibir' })
  dayShortName: string;

  @ApiProperty({
    type: WorkScheduleShiftDto,
    nullable: true,
    description: 'Turno padrão que o dia usa. null quando o dia tem horário próprio.',
  })
  defaultShift: WorkScheduleShiftDto | null;

  @ApiProperty({ example: '08:00', description: 'Início, HH:MM (do turno padrão ou próprio)' })
  startTime: string;

  @ApiProperty({ example: '18:00', description: 'Fim, HH:MM (do turno padrão ou próprio)' })
  endTime: string;
}

/** The professional profile returned inside a user with role PROFESSIONAL. */
export class ProfessionalResponseDto {
  @ApiProperty({
    example: 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a',
    description: 'ID do profissional (diferente do ID do usuário)',
  })
  id: string;

  @ApiProperty({
    type: [ProfessionalSpecialtyDto],
    description: 'Especialidades, em ordem alfabética',
  })
  specialties: ProfessionalSpecialtyDto[];

  @ApiProperty({
    enum: WEEK_DAYS,
    isArray: true,
    example: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
    description: 'Dias de atendimento, de segunda a domingo',
  })
  workDays: WeekDay[];

  @ApiProperty({
    type: [WorkScheduleDayDto],
    description: 'Jornada de trabalho: o horário de cada dia de atendimento, na mesma ordem',
  })
  workSchedule: WorkScheduleDayDto[];
}
