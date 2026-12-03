import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { DefaultShiftService } from './default-shift.service';
import { SetDefaultShiftDto } from './dto/default-shift-input.dto';
import { DefaultShiftResponseDto } from './dto/default-shift-response.dto';
import { ScheduleConflictResponseDto } from '../professional/dto/schedule-conflict.dto';

/**
 * Settings: only ADMIN can see and change the default shift. Other users still see its ranges
 * in each work day of the professional's profile (defaultTimeRanges).
 */
@ApiTags('Turno padrão')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@ApiForbiddenResponse({ description: 'Apenas administradores' })
@Controller('default-shift')
export class DefaultShiftController {
  constructor(private readonly defaultShiftService: DefaultShiftService) {}

  @Get()
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Ver turno padrão',
    description:
      'Retorna as faixas de horário do turno padrão do estabelecimento (lista vazia enquanto ' +
      'não foi configurado). Apenas administradores.',
  })
  @ApiOkResponse({ type: DefaultShiftResponseDto })
  get(): Promise<DefaultShiftResponseDto> {
    return this.defaultShiftService.get();
  }

  @Put()
  @Audit({
    module: 'Turno padrão',
    action: 'Editar',
    kind: 'update',
    target: () => ({ id: null, name: 'Turno padrão' }),
  })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Configurar turno padrão',
    description:
      'Define as faixas de horário do turno padrão do estabelecimento, substituindo as atuais ' +
      '(use mais de uma faixa para representar o almoço). Vale na hora para todos os dias de ' +
      'jornada sem faixas próprias; se algum agendamento futuro ficar fora das novas faixas, a ' +
      'alteração é recusada. Apenas administradores.',
  })
  @ApiOkResponse({ type: DefaultShiftResponseDto })
  @ApiBadRequestResponse({
    description: 'Faixas inválidas, lista vazia, fim antes do início ou faixas sobrepostas',
  })
  @ApiConflictResponse({
    type: ScheduleConflictResponseDto,
    description:
      'As novas faixas deixariam agendamentos futuros fora da jornada. O corpo traz em ' +
      '"appointments" todos esses agendamentos, com o profissional de cada um',
  })
  set(@Body() dto: SetDefaultShiftDto): Promise<DefaultShiftResponseDto> {
    return this.defaultShiftService.set(dto);
  }
}
