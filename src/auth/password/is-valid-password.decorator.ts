import { applyDecorators } from '@nestjs/common';
import { IsString, MinLength, ValidateBy } from 'class-validator';
import { MaxBytes } from '../../common/validators/max-bytes.validator';
import { PASSWORD_MAX_BYTES, PASSWORD_MIN_LENGTH, PASSWORD_RULES } from './password-policy';

export const PASSWORD_DESCRIPTION =
  `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres, com pelo menos uma letra maiúscula, ` +
  'um número e um caractere especial. Emojis não são permitidos.';

/**
 * Password that follows the password policy. Each rule is its own validator (with its own
 * name), so every failed rule shows its own message.
 */
export function IsValidPassword(): PropertyDecorator {
  return applyDecorators(
    IsString({ message: 'A senha deve ser um texto' }),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres`,
    }),
    MaxBytes(PASSWORD_MAX_BYTES, {
      message: `A senha é longa demais (máximo de ${PASSWORD_MAX_BYTES} bytes)`,
    }),
    ...PASSWORD_RULES.map((rule) =>
      ValidateBy(
        {
          name: rule.name,
          validator: {
            validate: (value: unknown) => typeof value === 'string' && rule.pattern.test(value),
          },
        },
        { message: rule.message },
      ),
    ),
  );
}
