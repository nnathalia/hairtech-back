import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Audit } from '../audit/audit.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import { DefaultShiftService } from './default-shift.service';
import { CreateDefaultShiftDto, UpdateDefaultShiftDto } from './dto/default-shift-input.dto';
import { DefaultShiftResponseDto } from './dto/default-shift-response.dto';

/**
 * Settings: only ADMIN can see and change default shifts. Other users still see the shift of
 * each work day inside the professional's profile.
 */
@ApiTags('Turnos padrão')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('default-shifts')
export class DefaultShiftController {
  constructor(private readonly defaultShiftService: DefaultShiftService) {}

  @Post()
  @Audit({ module: 'Turnos padrão', action: 'Criar', kind: 'create' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Criar turno padrão',
    description:
      'Cadastra o turno padrão, usado na jornada de trabalho dos profissionais. Só pode ' +
      'existir um: depois de cadastrado, edite-o em vez de criar outro. Apenas administradores.',
  })
  @ApiCreatedResponse({ type: DefaultShiftResponseDto })
  @ApiBadRequestResponse({ description: 'Campos inválidos ou fim antes do início' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiConflictResponse({ description: 'Já existe um turno padrão cadastrado' })
  create(@Body() dto: CreateDefaultShiftDto): Promise<DefaultShiftResponseDto> {
    return this.defaultShiftService.create(dto);
  }

  @Get()
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Listar turnos padrão',
    description: 'Lista todos os turnos padrão, por horário de início. Apenas administradores.',
  })
  @ApiOkResponse({ type: [DefaultShiftResponseDto] })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  findAll(): Promise<DefaultShiftResponseDto[]> {
    return this.defaultShiftService.findAll();
  }

  @Get(':id')
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Ver turno padrão',
    description: 'Retorna um turno padrão. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DefaultShiftResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Turno padrão não encontrado' })
  findOne(@UuidParam() id: string): Promise<DefaultShiftResponseDto> {
    return this.defaultShiftService.findOne(id);
  }

  @Patch(':id')
  @Audit({ module: 'Turnos padrão', action: 'Editar', kind: 'update' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Editar turno padrão',
    description:
      'Edita o turno padrão. Envie só os campos que vão mudar (pelo menos um). O novo horário ' +
      'vale na hora para todos os dias de jornada que usam este turno; se algum agendamento ' +
      'futuro ficar fora do novo horário, a edição é recusada. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: DefaultShiftResponseDto })
  @ApiBadRequestResponse({
    description: 'ID ou campos inválidos, nenhum campo enviado ou fim antes do início',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Turno padrão não encontrado' })
  @ApiConflictResponse({
    description:
      'Já existe um turno padrão com esse nome, ou o novo horário deixaria agendamentos futuros ' +
      'fora da jornada dos profissionais que usam o turno',
  })
  update(
    @UuidParam() id: string,
    @Body() dto: UpdateDefaultShiftDto,
  ): Promise<DefaultShiftResponseDto> {
    return this.defaultShiftService.update(id, dto);
  }

  @Delete(':id')
  @Audit({ module: 'Turnos padrão', action: 'Excluir', kind: 'delete' })
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir turno padrão',
    description:
      'Exclui o turno padrão permanentemente. Turnos usados na jornada de algum profissional ' +
      'não podem ser excluídos. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Turno padrão excluído' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Turno padrão não encontrado' })
  @ApiConflictResponse({ description: 'Turno padrão em uso' })
  remove(@UuidParam() id: string): Promise<void> {
    return this.defaultShiftService.remove(id);
  }
}
