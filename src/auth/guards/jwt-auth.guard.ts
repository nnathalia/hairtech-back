import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserService } from '../../user/user.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { TokenRevocationService } from '../token-revocation.service';
import type { AuthenticatedRequest, SessionUser } from '../types/jwt-payload';

const SESSION_ENDED = 'Sessão encerrada. Faça login novamente';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly tokenRevocation: TokenRevocationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Faça login para continuar');
    }

    request.user = await this.authenticate(token);
    return true;
  }

  /**
   * Checks a login token the same way for every caller (the guard and the API docs login):
   * signature, expiration, logout on this device, password change and deactivated user.
   */
  async authenticate(token: string): Promise<SessionUser> {
    let payload: SessionUser;
    try {
      payload = await this.jwtService.verifyAsync<SessionUser>(token);
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }
    // Tokens issued before logout existed have no id, so they couldn't be logged out
    if (!payload.jti) {
      throw new UnauthorizedException(SESSION_ENDED);
    }

    // Re-check the database so deactivated users, role changes and logouts take effect at once
    const [user, revoked] = await Promise.all([
      this.userService.findById(payload.sub),
      this.tokenRevocation.isRevoked(payload.jti),
    ]);
    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário não encontrado ou inativo');
    }
    // Logged out on this device, or password changed / user deactivated after the token was issued
    if (revoked || payload.sessionVersion !== user.sessionVersion) {
      throw new UnauthorizedException(SESSION_ENDED);
    }

    return {
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
