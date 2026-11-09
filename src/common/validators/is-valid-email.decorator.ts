import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { isEmail, IsNotEmpty, IsString, MaxLength, ValidateBy } from 'class-validator';

export const EMAIL_MAX_LENGTH = 160;

// Printable ASCII only: no accents, spaces or emojis (most mail providers reject them,
// and they allow look-alike addresses)
const ASCII_PRINTABLE = /^[\x21-\x7E]+$/;

/**
 * E-mail field: trimmed and lowercased, ASCII only, valid format, at most 160 characters.
 * Returns a single message per problem: invalid characters or invalid format.
 */
export function IsValidEmail(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)),
    IsString({ message: 'O e-mail deve ser um texto' }),
    IsNotEmpty({ message: 'O e-mail é obrigatório' }),
    ValidateBy(
      {
        name: 'isValidEmail',
        validator: {
          validate: (value: unknown) =>
            typeof value === 'string' &&
            ASCII_PRINTABLE.test(value) &&
            isEmail(value, { allow_utf8_local_part: false }),
        },
      },
      {
        message: ({ value }) =>
          typeof value === 'string' && !ASCII_PRINTABLE.test(value)
            ? 'E-mail com caracteres inválidos'
            : 'E-mail inválido',
      },
    ),
    MaxLength(EMAIL_MAX_LENGTH, {
      message: `O e-mail deve ter no máximo ${EMAIL_MAX_LENGTH} caracteres`,
    }),
  );
}
