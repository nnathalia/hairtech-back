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
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { UserConflictResponseDto } from './dto/upcoming-appointments-conflict.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import {
  CreateUserResponseDto,
  UserListResponseDto,
  UserResponseDto,
} from './dto/user-response.dto';
import { UserService } from './user.service';
import { Audit } from '../audit/audit.decorator';

@ApiTags('Usuários')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Apenas administradores' })
@Roles('ADMIN')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Audit({ module: 'Usuários', action: 'Criar', kind: 'create' })
  @ApiOperation({
    summary: 'Criar usuário',
    description:
      'Cria o usuário e envia para o e-mail dele o link de primeiro acesso, válido por 24 ' +
      'horas, para ele definir a senha. O e-mail é enviado depois que o cadastro é salvo: se ' +
      'o envio falhar, o cadastro continua salvo e os administradores recebem uma ' +
      'notificação para reenviar o link (POST /users/:id/first-access-link). Para o ' +
      'perfil PROFESSIONAL, envie também professional (especialidades e dias de atendimento): ' +
      'cada dia vira um dia da jornada de trabalho que segue o turno padrão do estabelecimento. ' +
      'Tudo é salvo junto, ou nada é salvo.',
  })
  @ApiCreatedResponse({ type: CreateUserResponseDto })
  @ApiBadRequestResponse({
    description:
      'Campos inválidos, professional ausente no perfil PROFESSIONAL (ou enviado em outro ' +
      'perfil), dia da semana inválido ou especialidade inexistente',
  })
  @ApiConflictResponse({
    description: 'E-mail já cadastrado, ou profissional cadastrado sem turno padrão configurado',
  })
  @ApiTooManyRequestsResponse({
    description:
      'Muitas requisições do mesmo IP, ou muitas operações de senha em andamento no servidor ' +
      '(tente de novo em alguns segundos)',
  })
  create(
    @Body() dto: CreateUserDto,
    @CurrentUser() user: SessionUser,
  ): Promise<CreateUserResponseDto> {
    return this.userService.create(dto, user.sub);
  }

  @Post(':id/first-access-link')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Audit({
    module: 'Usuários',
    action: 'Reenviar primeiro acesso',
    kind: 'update',
    summary: 'Reenviou o link de primeiro acesso.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Reenviar link de primeiro acesso',
    description:
      'Gera um novo link de primeiro acesso, válido por 24 horas, e o envia para o e-mail do ' +
      'usuário. O link anterior deixa de valer. Só para usuários ativos que ainda não ' +
      'definiram a senha. Se o e-mail não puder ser enviado, nada muda e o link anterior ' +
      'continua valendo.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Link enviado' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  @ApiConflictResponse({ description: 'Usuário inativo ou que já definiu a senha' })
  @ApiTooManyRequestsResponse({ description: 'Muitas tentativas, tente novamente em 1 minuto' })
  @ApiServiceUnavailableResponse({
    description: 'O servidor de e-mail não respondeu ou recusou o envio. Tente mais tarde',
  })
  resendFirstAccessLink(@UuidParam() id: string): Promise<void> {
    return this.userService.resendFirstAccessLink(id);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar usuários',
    description:
      'Lista os usuários em ordem alfabética de nome, com o perfil profissional de quem é ' +
      'PROFESSIONAL. Paginado (page e limit, padrão 20 e máximo 100 por página).',
  })
  @ApiOkResponse({ type: UserListResponseDto })
  @ApiBadRequestResponse({ description: 'Paginação inválida (ex.: limite acima de 100)' })
  findAll(@Query() query: PaginationQueryDto): Promise<UserListResponseDto> {
    return this.userService.findAll(query);
  }

  @Patch(':id')
  @Audit({ module: 'Usuários', action: 'Editar', kind: 'update' })
  @ApiOperation({
    summary: 'Editar usuário',
    description:
      'Edita nome, e-mail, status, perfil de acesso (role) e, para profissionais, ' +
      'especialidades e dias de atendimento (cada lista enviada substitui a atual; dias que ' +
      'continuam mantêm o horário e dias novos seguem o turno padrão). Envie só os campos que ' +
      'vão mudar (pelo menos um). A senha não é editável aqui: só o próprio usuário a define. ' +
      'Com "active": false o acesso é bloqueado na hora, as sessões abertas do usuário são ' +
      'encerradas e os tokens pendentes de primeiro acesso e de recuperação de senha são ' +
      'invalidados. Profissionais com agendamentos futuros não podem ser inativados: o 409 ' +
      'traz a relação desses agendamentos em "appointments". ' +
      'Troca de perfil (RN31): o administrador não pode alterar o próprio perfil; para ' +
      'PROFESSIONAL, quem nunca foi profissional precisa enviar professional com specialtyIds ' +
      'e workDays (o perfil profissional é criado junto) e quem já foi volta com o perfil ' +
      'profissional anterior; um PROFESSIONAL com agendamentos futuros não pode mudar de ' +
      'perfil (o mesmo 409 com "appointments"), e o ex-profissional deixa de aparecer em ' +
      'GET /professionals e de receber agendamentos. A troca encerra as sessões abertas do ' +
      'usuário e fica na auditoria com o perfil anterior e o novo.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({
    description:
      'ID ou campos inválidos, perfil inválido, nenhum campo enviado, tentativa de inativar ' +
      'a própria conta ou de alterar o próprio perfil, professional enviado quando o perfil ' +
      'final não é PROFESSIONAL, mudança para PROFESSIONAL sem specialtyIds e workDays (quem ' +
      'não tem perfil profissional anterior) ou especialidade inexistente',
  })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  @ApiConflictResponse({
    type: UserConflictResponseDto,
    description:
      'E-mail já cadastrado, edição simultânea do mesmo usuário, dia retirado com ' +
      'agendamentos futuros, dias novos (ou perfil profissional novo) sem turno padrão ' +
      'configurado, ou profissional com agendamentos futuros sendo inativado ou mudando de ' +
      'perfil. Nesse caso e no do dia retirado, o corpo traz também "appointments": a ' +
      'relação desses agendamentos, em ordem de data e horário.',
  })
  update(
    @UuidParam() id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: SessionUser,
  ): Promise<UserResponseDto> {
    return this.userService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @Audit({ module: 'Usuários', action: 'Excluir', kind: 'delete' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir usuário',
    description:
      'Exclui o usuário permanentemente, junto com os tokens dele. Não pode ser desfeito. ' +
      'Usuários com histórico ou agendamentos não podem ser excluídos: ' +
      'nesse caso, inative o usuário em "Editar usuário" com "active": false.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Usuário excluído' })
  @ApiBadRequestResponse({ description: 'ID inválido ou tentativa de excluir a própria conta' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  @ApiConflictResponse({ description: 'Usuário possui histórico ou agendamentos' })
  remove(@UuidParam() id: string, @CurrentUser() user: SessionUser): Promise<void> {
    return this.userService.remove(id, user.sub);
  }
}
