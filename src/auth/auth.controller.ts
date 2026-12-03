import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserResponseDto } from '../user/dto/user-response.dto';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import {
  ChangePasswordResponseDto,
  ForgotPasswordResponseDto,
  LoginResponseDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreatePasswordDto } from './dto/create-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import type { SessionUser } from './types/jwt-payload';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiTooManyRequestsResponse({
    description:
      'Muitas tentativas: mais de 5 por minuto do mesmo IP, e-mail bloqueado por 15 minutos ' +
      'após 5 falhas em 15 minutos, ou servidor com muitas operações de senha em andamento ' +
      '(tente de novo em alguns segundos; não conta como falha)',
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login',
    description:
      'Autentica com e-mail e senha e retorna o token de acesso (JWT). Após 5 tentativas ' +
      'malsucedidas para o mesmo e-mail em 15 minutos, novas tentativas são recusadas por 15 ' +
      'minutos (429), com liberação automática.',
  })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiBadRequestResponse({
    description: 'E-mail ou senha em formato inválido, ou rememberMe que não seja booleano',
  })
  @ApiUnauthorizedResponse({
    description:
      'E-mail ou senha inválidos. Também para usuário inativo, para não revelar a situação da conta',
  })
  login(@Body() dto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Usuário logado',
    description: 'Retorna os dados do usuário dono do token.',
  })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
  me(@CurrentUser() user: SessionUser): Promise<UserResponseDto> {
    return this.authService.me(user.sub);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Logout',
    description:
      'Encerra a sessão deste dispositivo: o token enviado deixa de valer. ' +
      'As sessões abertas em outros dispositivos continuam.',
  })
  @ApiNoContentResponse({ description: 'Sessão encerrada' })
  @ApiUnauthorizedResponse({ description: 'Token ausente, inválido, expirado ou já encerrado' })
  logout(@CurrentUser() user: SessionUser): Promise<void> {
    return this.authService.logout(user);
  }

  @Post('change-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiTooManyRequestsResponse({
    description:
      'Muitas tentativas (tente novamente em 1 minuto), ou muitas operações de senha em ' +
      'andamento no servidor (tente de novo em alguns segundos)',
  })
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Alterar a própria senha',
    description:
      'O usuário logado troca a própria senha informando a atual e a nova duas vezes ' +
      '(newPassword e confirmNewPassword, que precisam ser iguais). A sessão atual continua: a ' +
      'resposta traz um novo token, que substitui o antigo (o antigo deixa de valer) e expira ' +
      'quando o antigo expiraria. As outras sessões do usuário são encerradas, e os tokens ' +
      'pendentes de primeiro acesso e de recuperação de senha deixam de valer. Qualquer ' +
      'usuário logado.',
  })
  @ApiOkResponse({ type: ChangePasswordResponseDto, description: 'Senha alterada' })
  @ApiBadRequestResponse({
    description:
      'Campos inválidos, nova senha fora das regras, confirmação diferente da nova senha ' +
      '("As senhas não conferem"), senha atual incorreta ou nova senha igual à atual',
  })
  @ApiUnauthorizedResponse({
    description: 'Token ausente, inválido ou expirado, sessão encerrada, ou usuário inativo',
  })
  changePassword(
    @CurrentUser() user: SessionUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<ChangePasswordResponseDto> {
    return this.authService.changePassword(user, dto);
  }

  @Public()
  @Post('first-access')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiTooManyRequestsResponse({
    description:
      'Muitas tentativas (tente novamente em 1 minuto), ou muitas operações de senha em ' +
      'andamento no servidor (tente de novo em alguns segundos)',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Primeiro acesso',
    description:
      'Define a senha usando o token de primeiro acesso. A senha é enviada duas vezes ' +
      '(password e confirmPassword) e as duas precisam ser iguais.',
  })
  @ApiNoContentResponse({ description: 'Senha definida' })
  @ApiBadRequestResponse({
    description:
      'Token inválido ou expirado, senha fora das regras ou confirmação diferente da senha ' +
      '("As senhas não conferem")',
  })
  firstAccess(@Body() dto: CreatePasswordDto): Promise<void> {
    return this.authService.setPassword(dto, 'FIRST_ACCESS');
  }

  @Public()
  @Post('forgot-password')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiTooManyRequestsResponse({ description: 'Muitas tentativas, tente novamente em 1 minuto' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recuperar senha',
    description:
      'Envia o link de recuperação, válido por 30 minutos, para o e-mail, se ele estiver ' +
      'cadastrado e ativo. A resposta não espera o envio e é sempre a mesma. Cada e-mail ' +
      'recebe no máximo 1 link a cada 5 minutos; os pedidos antes disso têm a mesma resposta, ' +
      'sem novo token.',
  })
  @ApiOkResponse({ type: ForgotPasswordResponseDto })
  @ApiBadRequestResponse({ description: 'E-mail em formato inválido' })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<ForgotPasswordResponseDto> {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiTooManyRequestsResponse({
    description:
      'Muitas tentativas (tente novamente em 1 minuto), ou muitas operações de senha em ' +
      'andamento no servidor (tente de novo em alguns segundos)',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Redefinir senha',
    description:
      'Define uma nova senha usando o token de recuperação. A senha é enviada duas vezes ' +
      '(password e confirmPassword) e as duas precisam ser iguais.',
  })
  @ApiNoContentResponse({ description: 'Senha redefinida' })
  @ApiBadRequestResponse({
    description:
      'Token inválido ou expirado, senha fora das regras ou confirmação diferente da senha ' +
      '("As senhas não conferem")',
  })
  resetPassword(@Body() dto: CreatePasswordDto): Promise<void> {
    return this.authService.setPassword(dto, 'PASSWORD_RESET');
  }
}
