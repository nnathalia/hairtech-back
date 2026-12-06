import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { Public } from '../auth/decorators/public.decorator';
import { LoginDto } from '../auth/dto/login.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { DOCS_COOKIE, DOCS_PATH } from './api-docs.constants';
import { adminSession, docsEnabled, docsToken } from './api-docs.setup';
import { loginPage } from './login-page';

export const DOCS_ADMIN_ONLY = 'A documentação da API é só para administradores';

/**
 * Login da documentação (/docs/login), com a conta de administrador do sistema. Usa o mesmo
 * AuthService.login: bloqueio por tentativas, limite de operações de senha e auditoria.
 * O token fica num cookie HttpOnly que só vale nas rotas de /docs.
 */
@ApiExcludeController()
@Public()
@Controller(DOCS_PATH.slice(1))
export class ApiDocsController {
  constructor(
    private readonly authService: AuthService,
    private readonly jwtGuard: JwtAuthGuard,
    private readonly config: ConfigService,
  ) {}

  @Get('login')
  async page(@Req() req: Request, @Res() res: Response): Promise<void> {
    this.ensureEnabled();
    res.set('Cache-Control', 'no-store');
    // Já entrou: vai direto para a documentação
    if (await adminSession(this.jwtGuard, docsToken(req))) {
      res.redirect(302, DOCS_PATH);
      return;
    }
    res.type('html').send(loginPage());
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<void> {
    this.ensureEnabled();
    // Sem "manter conectado": a sessão da documentação dura o tempo normal do login
    const { accessToken, expiresIn } = await this.authService.login({
      email: dto.email,
      password: dto.password,
      rememberMe: false,
    });
    const session = await this.jwtGuard.authenticate(accessToken);
    if (session.role !== 'ADMIN') {
      // A senha estava certa, mas o perfil não pode: a sessão recém-aberta é encerrada na hora
      await this.authService.logout(session);
      throw new ForbiddenException(DOCS_ADMIN_ONLY);
    }
    res.cookie(DOCS_COOKIE, accessToken, {
      httpOnly: true,
      sameSite: 'strict',
      secure: this.config.get<string>('NODE_ENV') !== 'development',
      path: DOCS_PATH,
      maxAge: expiresIn * 1000,
    });
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res() res: Response): Promise<void> {
    this.ensureEnabled();
    const session = await adminSession(this.jwtGuard, docsToken(req));
    if (session) await this.authService.logout(session);
    res.clearCookie(DOCS_COOKIE, { path: DOCS_PATH });
    res.redirect(303, `${DOCS_PATH}/login`);
  }

  /** Com a documentação desligada, estas rotas também não existem. */
  private ensureEnabled(): void {
    if (!docsEnabled(this.config)) throw new NotFoundException();
  }
}
