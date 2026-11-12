import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hash, hashSync } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { AccessTokenService } from '../access-token/access-token.service';
import type { TokenType } from '../db/schema';
import { UserResponseDto } from '../user/dto/user-response.dto';
import { UserService } from '../user/user.service';
import { ForgotPasswordResponseDto, LoginResponseDto } from './dto/auth-response.dto';
import { CreatePasswordDto } from './dto/create-password.dto';
import { LoginDto } from './dto/login.dto';
import { BCRYPT_ROUNDS } from './password/password-policy';
import { TokenRevocationService } from './token-revocation.service';
import type { JwtPayload, SessionUser } from './types/jwt-payload';

@Injectable()
export class AuthService {
  // Compared against when the e-mail doesn't exist, so the response time doesn't reveal it
  private readonly dummyHash = hashSync('timing-attack-protection', BCRYPT_ROUNDS);

  constructor(
    private readonly userService: UserService,
    private readonly accessTokenService: AccessTokenService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly tokenRevocation: TokenRevocationService,
  ) {}

  /** Ends only the session of this token (this device); other devices stay signed in. */
  async logout(user: SessionUser): Promise<void> {
    await this.tokenRevocation.revoke(user.jti, user.sub, new Date(user.exp * 1000));
  }

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.userService.findByEmail(dto.email);

    // Same message in both cases so we don't reveal whether the e-mail exists
    const passwordMatches = await compare(dto.password, user?.passwordHash ?? this.dummyHash);
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    if (!user.active) {
      throw new ForbiddenException('Usuário inativo');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };
    // "Manter conectado" issues a longer-lived token. It's still ended at once by logout,
    // a password change or deactivation, since the JWT guard checks those on every request.
    const expiresIn = this.config.getOrThrow<number>(
      dto.rememberMe ? 'JWT_REMEMBER_EXPIRES_IN' : 'JWT_EXPIRES_IN',
    );
    // A unique id per token (per device), so logout can end just this session
    const accessToken = await this.jwtService.signAsync(payload, {
      jwtid: randomUUID(),
      expiresIn,
    });

    return { accessToken, expiresIn, user: await this.userService.toResponse(user) };
  }

  async me(userId: string): Promise<UserResponseDto> {
    const user = await this.userService.findById(userId);
    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário não encontrado ou inativo');
    }
    return this.userService.toResponse(user);
  }

  /** Sets the password using a FIRST_ACCESS or PASSWORD_RESET token. Password rules are checked in the DTO. */
  async setPassword(dto: CreatePasswordDto, type: TokenType): Promise<void> {
    const userId = await this.accessTokenService.consume(dto.token, type);
    const passwordHash = await hash(dto.password, BCRYPT_ROUNDS);
    await this.userService.updatePassword(userId, passwordHash);
  }

  async forgotPassword(email: string): Promise<ForgotPasswordResponseDto> {
    // Always the same response so we don't reveal which e-mails exist
    const response: ForgotPasswordResponseDto = {
      message:
        'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.',
    };

    const user = await this.userService.findByEmail(email);
    if (!user || !user.active) return response;

    const token = await this.accessTokenService.generate(user.id, 'PASSWORD_RESET');
    // TODO: send the token by e-mail

    if (this.config.get('NODE_ENV') === 'development') {
      response.token = token;
    }
    return response;
  }
}
