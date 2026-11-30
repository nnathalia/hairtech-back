import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserResponseDto } from '../../user/dto/user-response.dto';

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({
    example: 86400,
    description: 'Validade do token em segundos (24 horas, ou 30 dias com "manter conectado")',
  })
  expiresIn: number;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}

/** The new token of this device after changing the password (the old one stops working). */
export class ChangePasswordResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Novo token desta sessão. Substitui o token antigo, que deixa de valer',
  })
  accessToken: string;

  @ApiProperty({
    example: 86100,
    description:
      'Validade do novo token em segundos: o tempo que faltava para o token antigo expirar',
  })
  expiresIn: number;
}

export class ForgotPasswordResponseDto {
  @ApiProperty({
    example: 'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.',
  })
  message: string;

  @ApiPropertyOptional({ description: 'Retornado apenas em desenvolvimento' })
  token?: string;
}
