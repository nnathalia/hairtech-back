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

export class ForgotPasswordResponseDto {
  @ApiProperty({
    example: 'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.',
  })
  message: string;

  @ApiPropertyOptional({ description: 'Retornado apenas em desenvolvimento' })
  token?: string;
}
