import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Audit, type AuditContext, type AuditTarget } from '../audit/audit.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { WorkScheduleDayDto } from './dto/professional-response.dto';
import { SetWorkTimeRangesDto, WorkDayParamDto } from './dto/work-time-ranges.dto';
import { ProfessionalService } from './professional.service';
import { ScheduleConflictResponseDto } from './dto/schedule-conflict.dto';

/** "Segunda-feira: 08:00 às 12:00, 13:00 às 18:00" */
function workDayTarget({ response }: AuditContext): AuditTarget | undefined {
  const day = response as WorkScheduleDayDto | undefined;
  if (!day?.dayName) return undefined;
  const hours = day.timeRanges.map((r) => `${r.startTime} às ${r.endTime}`).join(', ');
  // A day of the logged-in professional's schedule: it has no id of its own
  return {
    id: null,
    name: `${day.dayName}: ${day.customHours ? hours : `turno padrão (${hours})`}`,
  };
}

/**
 * The logged-in professional's own work schedule (RN23, RN24, RN26). The admin authorizes the
 * days and their default shift in PATCH /users/:id; here the professional sets the hours.
 */
@ApiTags('Jornada de trabalho')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@ApiForbiddenResponse({ description: 'Apenas profissionais' })
@Roles('PROFESSIONAL')
@Controller('professionals/me/work-schedule')
export class WorkScheduleController {
  constructor(private readonly professionalService: ProfessionalService) {}

  @Get()
  @ApiOperation({
    summary: 'Ver minha jornada',
    description:
      'Retorna os dias de atendimento autorizados pelo administrador, cada um com as faixas de ' +
      'horário que valem: as cadastradas pelo profissional ou, sem elas, o turno padrão. Apenas ' +
      'profissionais.',
  })
  @ApiOkResponse({ type: [WorkScheduleDayDto] })
  @ApiNotFoundResponse({ description: 'Perfil profissional não encontrado' })
  findOwn(@CurrentUser() user: SessionUser): Promise<WorkScheduleDayDto[]> {
    return this.professionalService.ownSchedule(user);
  }

  @Put(':dayOfWeek')
  @Audit({
    module: 'Jornada de trabalho',
    action: 'Editar faixas',
    kind: 'update',
    target: workDayTarget,
  })
  @ApiOperation({
    summary: 'Definir faixas de horário do dia',
    description:
      'Substitui as faixas de horário de um dia de atendimento autorizado pelo administrador. ' +
      'Aceita várias faixas no mesmo dia (por exemplo, antes e depois do almoço), sem ' +
      'sobreposição. As faixas valem no lugar do turno padrão; uma lista vazia faz o dia voltar ' +
      'ao turno padrão. Agendamentos futuros precisam continuar cabendo em uma faixa. Apenas ' +
      'profissionais.',
  })
  @ApiOkResponse({ type: WorkScheduleDayDto })
  @ApiBadRequestResponse({
    description:
      'Dia ou faixas inválidos, fim antes do início, faixas sobrepostas ou dia não autorizado ' +
      'pelo administrador',
  })
  @ApiNotFoundResponse({ description: 'Perfil profissional não encontrado' })
  @ApiConflictResponse({
    type: ScheduleConflictResponseDto,
    description:
      'Algum agendamento futuro ficaria fora das novas faixas de horário. O corpo traz em ' +
      '"appointments" todos esses agendamentos',
  })
  setDay(
    @Param() { dayOfWeek }: WorkDayParamDto,
    @Body() dto: SetWorkTimeRangesDto,
    @CurrentUser() user: SessionUser,
  ): Promise<WorkScheduleDayDto> {
    return this.professionalService.setDayTimeRanges(user, dayOfWeek, dto);
  }
}
