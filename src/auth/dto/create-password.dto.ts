import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { MatchesField } from '../../common/validators/matches-field.decorator';
import { IsValidPassword, PASSWORD_DESCRIPTION } from '../password/is-valid-password.decorator';
import { PASSWORD_MIN_LENGTH } from '../password/password-policy';

/** First access and password reset: the token from the e-mail plus the new password, twice. */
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

  @ApiProperty({
    example: 'Cabelo@2026',
    description: 'Confirmação da senha: precisa ser exatamente igual ao campo password.',
  })
  @IsString({ message: 'A confirmação de senha deve ser um texto' })
  @IsNotEmpty({ message: 'A confirmação de senha é obrigatória' })
  @MatchesField('password')
  confirmPassword: string;
}
