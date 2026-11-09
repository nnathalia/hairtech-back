import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MinLength, ValidateBy } from 'class-validator';
import { MaxBytes } from '../../common/validators/max-bytes.validator';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULES,
} from '../password/password-policy';

/** One validator per rule, each with its own name, so every failed rule shows its own message. */
function PasswordRules(): PropertyDecorator {
  return (target, propertyKey) => {
    for (const rule of PASSWORD_RULES) {
      ValidateBy(
        {
          name: rule.name,
          validator: {
            validate: (value: unknown) => typeof value === 'string' && rule.pattern.test(value),
          },
        },
        { message: rule.message },
      )(target, propertyKey);
    }
  };
}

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
    description: `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com pelo menos uma letra maiúscula, um número e um caractere especial. Emojis não são permitidos.`,
  })
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres`,
  })
  @MaxBytes(PASSWORD_MAX_BYTES, {
    message: `A senha é longa demais (máximo de ${PASSWORD_MAX_BYTES} bytes)`,
  })
  @PasswordRules()
  password: string;
}
