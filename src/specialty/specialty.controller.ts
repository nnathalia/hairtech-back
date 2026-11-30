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
import { CreateSpecialtyDto } from './dto/create-specialty.dto';
import { ListSpecialtiesQueryDto } from './dto/list-specialties-query.dto';
import { SpecialtyListResponseDto, SpecialtyResponseDto } from './dto/specialty-response.dto';
import { UpdateSpecialtyDto } from './dto/update-specialty.dto';
import { SpecialtyService } from './specialty.service';
import { Audit } from '../audit/audit.decorator';

/** Any logged-in user can read specialties. Only ADMIN can create, edit and delete. */
@ApiTags('Especialidades')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('specialties')
export class SpecialtyController {
  constructor(private readonly specialtyService: SpecialtyService) {}

  @Post()
  @Audit({ module: 'Especialidades', action: 'Criar', kind: 'create' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Criar especialidade',
    description: 'Cadastra uma especialidade dos profissionais. Apenas administradores.',
  })
  @ApiCreatedResponse({ type: SpecialtyResponseDto })
  @ApiBadRequestResponse({ description: 'Campos inválidos' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiConflictResponse({ description: 'Já existe uma especialidade com esse nome' })
  create(@Body() dto: CreateSpecialtyDto): Promise<SpecialtyResponseDto> {
    return this.specialtyService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar especialidades',
    description:
      'Lista as especialidades em ordem alfabética, com paginação e busca opcional por nome. ' +
      'Disponível para qualquer usuário logado.',
  })
  @ApiOkResponse({ type: SpecialtyListResponseDto })
  @ApiBadRequestResponse({ description: 'Parâmetros de busca ou paginação inválidos' })
  findAll(@Query() query: ListSpecialtiesQueryDto): Promise<SpecialtyListResponseDto> {
    return this.specialtyService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver especialidade',
    description: 'Retorna os dados de uma especialidade. Disponível para qualquer usuário logado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SpecialtyResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Especialidade não encontrada' })
  findOne(@UuidParam() id: string): Promise<SpecialtyResponseDto> {
    return this.specialtyService.findOne(id);
  }

  @Patch(':id')
  @Audit({ module: 'Especialidades', action: 'Editar', kind: 'update' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Editar especialidade',
    description:
      'Edita a especialidade. Envie só os campos que vão mudar (pelo menos um). A descrição ' +
      'aceita null para apagar. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: SpecialtyResponseDto })
  @ApiBadRequestResponse({ description: 'ID ou campos inválidos, ou nenhum campo enviado' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Especialidade não encontrada' })
  @ApiConflictResponse({ description: 'Já existe uma especialidade com esse nome' })
  update(@UuidParam() id: string, @Body() dto: UpdateSpecialtyDto): Promise<SpecialtyResponseDto> {
    return this.specialtyService.update(id, dto);
  }

  @Delete(':id')
  @Audit({ module: 'Especialidades', action: 'Excluir', kind: 'delete' })
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir especialidade',
    description:
      'Exclui a especialidade permanentemente. Especialidades em uso não podem ser ' +
      'excluídas. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Especialidade excluída' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Especialidade não encontrada' })
  @ApiConflictResponse({
    description:
      'Especialidade em uso. A mensagem diz quantos serviços e profissionais a usam e quais ' +
      '(até 5 nomes de cada)',
  })
  remove(@UuidParam() id: string): Promise<void> {
    return this.specialtyService.remove(id);
  }
}
