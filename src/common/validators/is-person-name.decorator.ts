import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 120;

/**
 * Person name: letters (with or without accents) joined by space, hyphen, apostrophe or
 * period (e.g. "D'Ávila", "J. Silva"). Accents are normalized (NFC) and repeated spaces
 * collapsed: "  Ana   Souza " -> "Ana Souza".
 */
export function IsPersonName(): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : value,
    ),
    IsString({ message: 'O nome deve ser um texto' }),
    IsNotEmpty({ message: 'O nome é obrigatório' }),
    MinLength(NAME_MIN_LENGTH, {
      message: `O nome deve ter pelo menos ${NAME_MIN_LENGTH} caracteres`,
    }),
    MaxLength(NAME_MAX_LENGTH, {
      message: `O nome deve ter no máximo ${NAME_MAX_LENGTH} caracteres`,
    }),
    Matches(/^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u, {
      message: 'Nome com caracteres inválidos',
    }),
  );
}
