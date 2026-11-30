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
import { CategoryService } from './category.service';
import { CategoryListResponseDto, CategoryResponseDto } from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { ListCategoriesQueryDto } from './dto/list-categories-query.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Audit } from '../audit/audit.decorator';

/** Any logged-in user can read categories. Only ADMIN can create, edit and delete. */
@ApiTags('Categorias')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @Post()
  @Audit({ module: 'Categorias', action: 'Criar', kind: 'create' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Criar categoria',
    description: 'Cadastra uma categoria de serviços. Apenas administradores.',
  })
  @ApiCreatedResponse({ type: CategoryResponseDto })
  @ApiBadRequestResponse({ description: 'Campos inválidos' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiConflictResponse({ description: 'Já existe uma categoria com esse nome' })
  create(@Body() dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    return this.categoryService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar categorias',
    description:
      'Lista as categorias em ordem alfabética, com paginação e busca opcional por nome. ' +
      'Disponível para qualquer usuário logado.',
  })
  @ApiOkResponse({ type: CategoryListResponseDto })
  @ApiBadRequestResponse({ description: 'Parâmetros de busca ou paginação inválidos' })
  findAll(@Query() query: ListCategoriesQueryDto): Promise<CategoryListResponseDto> {
    return this.categoryService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver categoria',
    description: 'Retorna os dados de uma categoria. Disponível para qualquer usuário logado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CategoryResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Categoria não encontrada' })
  findOne(@UuidParam() id: string): Promise<CategoryResponseDto> {
    return this.categoryService.findOne(id);
  }

  @Patch(':id')
  @Audit({ module: 'Categorias', action: 'Editar', kind: 'update' })
  @Roles('ADMIN')
  @ApiOperation({
    summary: 'Editar categoria',
    description:
      'Edita a categoria. Envie só os campos que vão mudar (pelo menos um). A descrição ' +
      'aceita null para apagar. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CategoryResponseDto })
  @ApiBadRequestResponse({ description: 'ID ou campos inválidos, ou nenhum campo enviado' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Categoria não encontrada' })
  @ApiConflictResponse({ description: 'Já existe uma categoria com esse nome' })
  update(@UuidParam() id: string, @Body() dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
    return this.categoryService.update(id, dto);
  }

  @Delete(':id')
  @Audit({ module: 'Categorias', action: 'Excluir', kind: 'delete' })
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir categoria',
    description:
      'Exclui a categoria permanentemente. Categorias com serviços vinculados não podem ser ' +
      'excluídas. Apenas administradores.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Categoria excluída' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores' })
  @ApiNotFoundResponse({ description: 'Categoria não encontrada' })
  @ApiConflictResponse({
    description:
      'Categoria com serviços vinculados. A mensagem diz quantos são e quais (até 5 nomes)',
  })
  remove(@UuidParam() id: string): Promise<void> {
    return this.categoryService.remove(id);
  }
}
