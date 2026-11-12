import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { trimString } from '../transforms';

export const CATALOG_NAME_MIN_LENGTH = 2;

export const CATALOG_NAME_DESCRIPTION =
  'Letras (com ou sem acento), números, espaços e os símbolos & / - + . , ( ). ' +
  'Precisa ter ao menos uma letra.';

/**
 * Name of a catalog item (category, service...): e.g. "Unhas & Pés", "Barba/Bigode",
 * "Coloração (tintura)". Accents are normalized (NFC) and repeated spaces collapsed.
 */
export function IsCatalogName(maxLength: number): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : value,
    ),
    IsString({ message: 'O nome deve ser um texto' }),
    IsNotEmpty({ message: 'O nome é obrigatório' }),
    MinLength(CATALOG_NAME_MIN_LENGTH, {
      message: `O nome deve ter pelo menos ${CATALOG_NAME_MIN_LENGTH} caracteres`,
    }),
    MaxLength(maxLength, { message: `O nome deve ter no máximo ${maxLength} caracteres` }),
    Matches(/^(?=.*\p{L})[\p{L}\p{M}\p{N} '’.,&/()+-]+$/u, {
      message: 'Nome com caracteres inválidos',
    }),
  );
}

/** Optional description of a catalog item. Trimmed; null clears it on update. */
export function IsCatalogDescription(maxLength: number): PropertyDecorator {
  return applyDecorators(
    IsOptional(),
    Transform(trimString),
    IsString({ message: 'A descrição deve ser um texto' }),
    MaxLength(maxLength, { message: `A descrição deve ter no máximo ${maxLength} caracteres` }),
  );
}
