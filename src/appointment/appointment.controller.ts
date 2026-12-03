import { Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import { AppointmentService } from './appointment.service';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment-input.dto';
import { AppointmentListResponseDto, AppointmentResponseDto } from './dto/appointment-response.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { AvailableSlotsQueryDto, AvailableSlotsResponseDto } from './dto/available-slots.dto';
import { Audit, type AuditContext, type AuditTarget } from '../audit/audit.decorator';
import type { AppointmentStatus } from '../db/schema';
import { appointmentName } from './appointment-audit';
import { STATUS_LABELS } from './appointment-status';

/** The appointment's id, named "Mariana Costa, Coloração completa, 2026-11-20 14:00" */
function appointmentTarget({ response }: AuditContext): AuditTarget | undefined {
  const a = response as AppointmentResponseDto | undefined;
  if (!a?.id) return undefined;
  return { id: a.id, name: appointmentName(a) };
}

/**
 * ADMIN and RECEPTIONIST manage every appointment. A PROFESSIONAL sees only their own and moves
 * them to COMPLETED or NO_SHOW. There is no DELETE: appointments are canceled.
 */
@ApiTags('Agendamentos')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('appointments')
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Post()
  @Audit({ module: 'Agendamentos', action: 'Criar', kind: 'create', target: appointmentTarget })
  @Roles('ADMIN', 'RECEPTIONIST')
  @ApiOperation({
    summary: 'Criar agendamento',
    description:
      'Agenda um serviço para um cliente com um profissional. A duração e o valor são copiados ' +
      'do serviço. O profissional precisa estar ativo, ter a especialidade do serviço, atender ' +
      'no dia da semana, ter o atendimento inteiro dentro do horário da jornada do dia e estar ' +
      'livre no horário. Administradores e recepcionistas.',
  })
  @ApiCreatedResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'Campos inválidos, cliente/serviço/profissional inexistente ou inativo, profissional sem a ' +
      'especialidade ou que não atende no dia, horário fora da jornada do profissional, ou ' +
      'data/horário no passado',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  @ApiConflictResponse({ description: 'O profissional já tem um agendamento nesse horário' })
  create(
    @Body() dto: CreateAppointmentDto,
    @CurrentUser() user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentService.create(dto, user);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar agendamentos',
    description:
      'Lista os agendamentos por data e horário, com paginação e filtros. Profissionais veem só ' +
      'os próprios.',
  })
  @ApiOkResponse({ type: AppointmentListResponseDto })
  @ApiBadRequestResponse({ description: 'Filtros ou paginação inválidos' })
  findAll(
    @Query() query: ListAppointmentsQueryDto,
    @CurrentUser() user: SessionUser,
  ): Promise<AppointmentListResponseDto> {
    return this.appointmentService.findAll(query, user);
  }

  @Get('available-slots')
  @Roles('ADMIN', 'RECEPTIONIST')
  @ApiOperation({
    summary: 'Horários disponíveis',
    description:
      'Lista os horários para agendar um serviço com um profissional em um dia: de 30 em 30 ' +
      'minutos a partir do início de cada faixa de horário do profissional, só os em que o ' +
      'serviço cabe inteiro na faixa. Cada horário traz available: false quando conflita com ' +
      'outro agendamento ou já passou, para ser exibido como indisponível. Apenas ' +
      'administradores e recepcionistas.',
  })
  @ApiOkResponse({ type: AvailableSlotsResponseDto })
  @ApiBadRequestResponse({
    description:
      'Parâmetros inválidos, profissional não informado, serviço ou profissional inexistente ou ' +
      'inativo, ou profissional sem a especialidade do serviço',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  availableSlots(@Query() query: AvailableSlotsQueryDto): Promise<AvailableSlotsResponseDto> {
    return this.appointmentService.availableSlots(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver agendamento',
    description: 'Retorna um agendamento. Profissionais só veem os próprios.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado' })
  findOne(
    @UuidParam() id: string,
    @CurrentUser() user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentService.findOne(id, user);
  }

  @Patch(':id')
  @Audit({ module: 'Agendamentos', action: 'Editar', kind: 'update', target: appointmentTarget })
  @Roles('ADMIN', 'RECEPTIONIST')
  @ApiOperation({
    summary: 'Editar agendamento',
    description:
      'Edita um agendamento com status Agendado ou Confirmado. Envie só os campos que vão mudar ' +
      '(pelo menos um). Mudar o serviço copia a duração e o valor do novo serviço. As regras do ' +
      'agendamento são conferidas de novo. Administradores e recepcionistas.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'ID ou campos inválidos, nenhum campo enviado, agendamento que não pode mais ser editado ' +
      'ou regra de agendamento violada (inclusive horário fora da jornada do profissional)',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado' })
  @ApiConflictResponse({ description: 'O profissional já tem um agendamento nesse horário' })
  update(
    @UuidParam() id: string,
    @Body() dto: UpdateAppointmentDto,
    @CurrentUser() user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentService.update(id, dto, user);
  }

  @Patch(':id/status')
  @Audit({
    module: 'Agendamentos',
    action: 'Alterar status',
    kind: 'status',
    target: appointmentTarget,
    statusLabel: (status) => STATUS_LABELS[status as AppointmentStatus] ?? status,
  })
  @ApiOperation({
    summary: 'Mudar status do agendamento',
    description:
      'Agendado → Confirmado → Em andamento → Concluído. Em andamento é atribuído ' +
      'automaticamente pelo sistema no horário de início de um agendamento Confirmado, e ' +
      'também pode ser escolhido aqui, só no dia do agendamento (para começar antes do ' +
      'horário). Não compareceu só a partir do horário de início (de Confirmado ou de Em ' +
      'andamento); antes dele, cancele. Cancelado só antes do atendimento começar. Concluído, ' +
      'Cancelado e Não compareceu são finais. Profissionais só mudam os próprios agendamentos, ' +
      'para Em andamento, Concluído ou Não compareceu.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: AppointmentResponseDto })
  @ApiBadRequestResponse({
    description:
      'ID ou status inválido, mudança de status não permitida, Em andamento fora do dia do ' +
      'agendamento, ou Não compareceu antes do horário de início',
  })
  @ApiForbiddenResponse({ description: 'Status que profissionais não podem usar' })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado' })
  @ApiConflictResponse({ description: 'O status mudou enquanto era alterado' })
  updateStatus(
    @UuidParam() id: string,
    @Body() dto: UpdateAppointmentStatusDto,
    @CurrentUser() user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    return this.appointmentService.updateStatus(id, dto.status, user);
  }
}
