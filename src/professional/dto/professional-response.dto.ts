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

  @ApiProperty({ example: '08:00', description: 'Início do turno, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '18:00', description: 'Fim do turno, HH:MM' })
  endTime: string;
}

export class WorkTimeRangeDto {
  @ApiProperty({ example: '08:00', description: 'Início da faixa, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '12:00', description: 'Fim da faixa, HH:MM' })
  endTime: string;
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
    description:
      'Turno padrão do dia. Vale quando o profissional não cadastrou faixas próprias para o dia.',
  })
  defaultShift: WorkScheduleShiftDto;

  @ApiProperty({
    example: true,
    description:
      'true quando o profissional cadastrou faixas próprias para o dia (elas valem no lugar do ' +
      'turno padrão); false quando o dia segue o turno padrão',
  })
  customHours: boolean;

  @ApiProperty({
    type: [WorkTimeRangeDto],
    example: [
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ],
    description:
      'Faixas de horário que valem no dia, em ordem: as próprias do profissional ou, sem elas, ' +
      'uma faixa com o horário do turno padrão. Um atendimento precisa caber inteiro em uma faixa.',
  })
  timeRanges: WorkTimeRangeDto[];

  @ApiProperty({ example: '08:00', description: 'Início da primeira faixa do dia, HH:MM' })
  startTime: string;

  @ApiProperty({ example: '18:00', description: 'Fim da última faixa do dia, HH:MM' })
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

/** One item of GET /professionals: the professional profile with the user's name. */
export class ProfessionalListItemDto extends ProfessionalResponseDto {
  @ApiProperty({
    example: 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c',
    description: 'ID do usuário do profissional',
  })
  userId: string;

  @ApiProperty({ example: 'Kenji Kishimoto' })
  name: string;
}
