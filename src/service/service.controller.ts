import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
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
import { Roles } from '../auth/decorators/roles.decorator';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import { CreateServiceDto } from './dto/create-service.dto';
import { ListServicesQueryDto } from './dto/list-services-query.dto';
import { ServiceListResponseDto, ServiceResponseDto } from './dto/service-response.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServiceService } from './service.service';
import { Audit } from '../audit/audit.decorator';

/** Any logged-in user can read services. Only ADMIN can create, edit and delete. */
@ApiTags('Serviços')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('services')
export class ServiceController {
  constructor(private readonly serviceService: ServiceService) {}

  @Post()
  @Audit({ module: 'Serviços', action: 'Criar', kind: 'create' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Criar serviço',
    description:
      'Cadastra um serviço do salão, com uma categoria e uma especialidade. Apenas administradores.',
  })
  @ApiCreatedResponse({ type: ServiceResponseDto })
  @ApiBadRequestResponse({
    description: 'Campos inválidos, ou categoria ou especialidade inexistente',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiConflictResponse({ description: 'Já existe um serviço com esse nome' })
  create(@Body() dto: CreateServiceDto): Promise<ServiceResponseDto> {
    return this.serviceService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar serviços',
    description:
      'Lista os serviços em ordem alfabética, com paginação, busca por nome e filtros por ' +
      'categoria, especialidade e status. Disponível para qualquer usuário logado.',
  })
  @ApiOkResponse({ type: ServiceListResponseDto })
  @ApiBadRequestResponse({ description: 'Parâmetros de busca, filtro ou paginação inválidos' })
  findAll(@Query() query: ListServicesQueryDto): Promise<ServiceListResponseDto> {
    return this.serviceService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver serviço',
    description: 'Retorna os dados de um serviço. Disponível para qualquer usuário logado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ServiceResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Serviço não encontrado' })
  findOne(@UuidParam() id: string): Promise<ServiceResponseDto> {
    return this.serviceService.findOne(id);
  }

  @Patch(':id')
  @Audit({ module: 'Serviços', action: 'Editar', kind: 'update' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Editar serviço',
    description:
      'Edita o serviço. Envie só os campos que vão mudar (pelo menos um). active: false ' +
      'inativa o serviço. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ServiceResponseDto })
  @ApiBadRequestResponse({
    description:
      'ID ou campos inválidos, nenhum campo enviado, ou categoria ou especialidade inexistente',
  })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Serviço não encontrado' })
  @ApiConflictResponse({ description: 'Já existe um serviço com esse nome' })
  update(@UuidParam() id: string, @Body() dto: UpdateServiceDto): Promise<ServiceResponseDto> {
    return this.serviceService.update(id, dto);
  }

  @Delete(':id')
  @Audit({ module: 'Serviços', action: 'Excluir', kind: 'delete' })
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir serviço',
    description:
      'Exclui o serviço permanentemente. Serviços em uso não podem ser excluídos; inative-os ' +
      'com PATCH (active: false). Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Serviço excluído' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Serviço não encontrado' })
  @ApiConflictResponse({
    description:
      'Serviço com agendamentos. A mensagem diz quantos impedem a exclusão; inative o serviço',
  })
  remove(@UuidParam() id: string): Promise<void> {
    return this.serviceService.remove(id);
  }
}
