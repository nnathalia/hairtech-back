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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { CustomerService } from './customer.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { CustomerHistoryResponseDto } from './dto/customer-history-response.dto';
import { CustomerListResponseDto, CustomerResponseDto } from './dto/customer-response.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { Audit } from '../audit/audit.decorator';

/**
 * Any logged-in user can read customers, but a professional only sees those of their own
 * appointments (RN07). Only ADMIN and RECEPTIONIST can create, edit and delete.
 */
@ApiTags('Clientes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('customers')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Post()
  @Audit({ module: 'Clientes', action: 'Criar', kind: 'create' })
  @Roles('ADMIN', 'RECEPTIONIST')
  @ApiOperation({
    summary: 'Criar cliente',
    description: 'Cadastra um cliente. Disponível para administradores e recepcionistas.',
  })
  @ApiCreatedResponse({ type: CustomerResponseDto })
  @ApiBadRequestResponse({ description: 'Campos inválidos' })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  @ApiConflictResponse({ description: 'Telefone já cadastrado para outro cliente' })
  create(@Body() dto: CreateCustomerDto): Promise<CustomerResponseDto> {
    return this.customerService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar clientes',
    description:
      'Lista os clientes com paginação e busca opcional por nome ou telefone, em ordem ' +
      'alfabética ou pela última visita (sort=lastVisit). Cada cliente traz a data de ' +
      'cadastro (createdAt, o "Cliente desde"), a quantidade de visitas e a data da última ' +
      'visita, contando só os atendimentos concluídos, como no histórico. Qualquer usuário ' +
      'logado; profissionais veem só os clientes dos próprios agendamentos, mas as visitas ' +
      'contam todos os profissionais.',
  })
  @ApiOkResponse({ type: CustomerListResponseDto })
  @ApiBadRequestResponse({ description: 'Parâmetros de busca, ordenação ou paginação inválidos' })
  findAll(
    @Query() query: ListCustomersQueryDto,
    @CurrentUser() user: SessionUser,
  ): Promise<CustomerListResponseDto> {
    return this.customerService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ver cliente',
    description:
      'Retorna os dados de um cliente, com a data de cadastro (createdAt), a quantidade de ' +
      'visitas e a data da última visita (só atendimentos concluídos). Qualquer usuário ' +
      'logado; profissionais só veem os clientes dos próprios agendamentos (os demais ' +
      'respondem 404).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Cliente não encontrado' })
  findOne(@UuidParam() id: string, @CurrentUser() user: SessionUser): Promise<CustomerResponseDto> {
    return this.customerService.findOne(id, user);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Histórico do cliente',
    description:
      'Lista os atendimentos concluídos do cliente, do mais recente para o mais antigo, com ' +
      'paginação. Só agendamentos com status Concluído fazem parte do histórico. Qualquer ' +
      'usuário logado; profissionais só consultam clientes dos próprios agendamentos, mas veem ' +
      'o histórico completo deles, com todos os profissionais. O campo summary traz o total de ' +
      'atendimentos e o valor acumulado de todo o histórico, não só da página.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CustomerHistoryResponseDto })
  @ApiBadRequestResponse({ description: 'ID ou paginação inválidos' })
  @ApiNotFoundResponse({
    description: 'Cliente não encontrado (ou sem agendamento com o profissional logado)',
  })
  history(
    @UuidParam() id: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: SessionUser,
  ): Promise<CustomerHistoryResponseDto> {
    return this.customerService.history(id, query, user);
  }

  @Patch(':id')
  @Audit({ module: 'Clientes', action: 'Editar', kind: 'update' })
  @Roles('ADMIN', 'RECEPTIONIST')
  @ApiOperation({
    summary: 'Editar cliente',
    description:
      'Edita os dados do cliente. Envie só os campos que vão mudar (pelo menos um). ' +
      'Data de nascimento e observações aceitam null para apagar. ' +
      'Disponível para administradores e recepcionistas.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: CustomerResponseDto })
  @ApiBadRequestResponse({ description: 'ID ou campos inválidos, ou nenhum campo enviado' })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  @ApiNotFoundResponse({ description: 'Cliente não encontrado' })
  @ApiConflictResponse({ description: 'Telefone já cadastrado para outro cliente' })
  update(@UuidParam() id: string, @Body() dto: UpdateCustomerDto): Promise<CustomerResponseDto> {
    return this.customerService.update(id, dto);
  }

  @Delete(':id')
  @Audit({ module: 'Clientes', action: 'Excluir', kind: 'delete' })
  @Roles('ADMIN', 'RECEPTIONIST')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir cliente',
    description:
      'Exclui o cliente permanentemente. Clientes com histórico ou agendamentos não podem ' +
      'ser excluídos. Disponível para administradores e recepcionistas.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Cliente excluído' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
  @ApiNotFoundResponse({ description: 'Cliente não encontrado' })
  @ApiConflictResponse({
    description: 'Cliente com agendamentos. A mensagem diz quantos agendamentos impedem a exclusão',
  })
  remove(@UuidParam() id: string): Promise<void> {
    return this.customerService.remove(id);
  }
}
