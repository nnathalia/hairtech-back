import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { IsValidPassword, PASSWORD_DESCRIPTION } from '../password/is-valid-password.decorator';
import { PASSWORD_MIN_LENGTH } from '../password/password-policy';

export class CreatePasswordDto {
  @ApiProperty({ description: 'Token recebido por e-mail (64 caracteres hexadecimais)' })
  @IsString({ message: 'O token deve ser um texto' })
  @IsNotEmpty({ message: 'O token é obrigatório' })
  // Same message as an unknown token, so the format doesn't hint anything
  @Matches(/^[a-f0-9]{64}$/, { message: 'Token inválido ou expirado' })
  token: string;

  @ApiProperty({
    example: 'Cabelo@2026',
    minLength: PASSWORD_MIN_LENGTH,
    description: PASSWORD_DESCRIPTION,
  })
  @IsValidPassword()
  password: string;
}
