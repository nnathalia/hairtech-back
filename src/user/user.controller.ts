import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { JwtPayload } from '../auth/types/jwt-payload';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreateUserResponseDto, UserResponseDto } from './dto/user-response.dto';
import { UserService } from './user.service';

/** Route param ":id" that must be a UUID */
const UserId = () =>
  Param(
    'id',
    new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('ID inválido') }),
  );

@ApiTags('Usuários')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Apenas administradores' })
@Roles('ADMIN')
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @ApiOperation({
    summary: 'Criar usuário',
    description: 'Cria o usuário e gera o token de primeiro acesso para ele definir a senha.',
  })
  @ApiCreatedResponse({ type: CreateUserResponseDto })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  create(@Body() dto: CreateUserDto): Promise<CreateUserResponseDto> {
    return this.userService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar usuários' })
  @ApiOkResponse({ type: [UserResponseDto] })
  findAll(): Promise<UserResponseDto[]> {
    return this.userService.findAll();
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Editar usuário',
    description:
      'Edita nome, e-mail, senha e/ou status do usuário. Envie só os campos que vão mudar ' +
      '(pelo menos um). Com "active": false o acesso é bloqueado na hora. Trocar a senha ou ' +
      'inativar encerra as sessões abertas do usuário (ele precisa fazer login de novo) e ' +
      'invalida os tokens pendentes de primeiro acesso e de recuperação de senha.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({
    description:
      'ID ou campos inválidos, nenhum campo enviado, ou tentativa de inativar a própria conta',
  })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  update(
    @UserId() id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: JwtPayload,
  ): Promise<UserResponseDto> {
    return this.userService.update(id, dto, user.sub);
  }

  @Delete(':id')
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
  remove(@UserId() id: string, @CurrentUser() user: JwtPayload): Promise<void> {
    return this.userService.remove(id, user.sub);
  }
}
