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

  @Patch(':id/deactivate')
  @ApiOperation({
    summary: 'Inativar usuário',
    description:
      'Bloqueia o acesso do usuário imediatamente e invalida os tokens de primeiro acesso ' +
      'e de recuperação de senha pendentes. Os dados são mantidos e ele pode ser reativado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido ou tentativa de inativar a própria conta' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  deactivate(@UserId() id: string, @CurrentUser() user: JwtPayload): Promise<UserResponseDto> {
    return this.userService.deactivate(id, user.sub);
  }

  @Patch(':id/activate')
  @ApiOperation({
    summary: 'Reativar usuário',
    description: 'Libera novamente o acesso de um usuário inativado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  activate(@UserId() id: string): Promise<UserResponseDto> {
    return this.userService.activate(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir usuário',
    description:
      'Exclui o usuário permanentemente, junto com os tokens dele. Não pode ser desfeito. ' +
      'Usuários com histórico ou agendamentos não podem ser excluídos: ' +
      'nesse caso, use "Inativar usuário".',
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
