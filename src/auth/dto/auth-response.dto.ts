import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserResponseDto } from '../../user/dto/user-response.dto';

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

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
