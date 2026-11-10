import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { IsValidEmail } from '../../common/validators/is-valid-email.decorator';

export class LoginDto {
  @ApiProperty({ example: 'admin@exemplo.com' })
  @IsValidEmail()
  email: string;

  @ApiProperty({ example: 'Cabelo@2026' })
  @IsString({ message: 'A senha deve ser um texto' })
  @IsNotEmpty({ message: 'A senha é obrigatória' })
  password: string;

  @ApiPropertyOptional({
    example: true,
    default: false,
    description:
      '"Manter conectado": true gera um token que vale JWT_REMEMBER_EXPIRES_IN (padrão: 30 dias) ' +
      'em vez de JWT_EXPIRES_IN (padrão: 24 horas).',
  })
  @IsOptional()
  @IsBoolean({ message: 'Manter conectado inválido' })
  rememberMe?: boolean;
}
