import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, ValidateBy } from 'class-validator';

// Characters people use when typing a phone: digits, spaces, ( ) + - .
const PHONE_INPUT = /^[\d\s()+\-.]+$/;

/**
 * Brazilian phone, stored as digits only (area code + number) so the same phone can't be
 * saved twice in different formats: "(11) 98765-4321", "+55 11 98765-4321" -> "11987654321".
 * Returns null when the text can't be a phone (letters or other symbols).
 */
export function normalizePhoneBR(value: string): string | null {
  if (!PHONE_INPUT.test(value)) return null;
  let digits = value.replace(/\D/g, '');
  // Country code 55 in front of a full number (12 or 13 digits)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }
  return digits;
}

/** Area code 11–99, then 8 digits (landline) or 9 digits starting with 9 (mobile). */
export function isValidPhoneBR(digits: string): boolean {
  return /^[1-9][1-9](?:9\d{8}|[2-8]\d{7})$/.test(digits);
}

/** Brazilian phone field: accepts common formats and is normalized to digits only. */
export function IsPhoneBR(): PropertyDecorator {
  return applyDecorators(
    // Keeps the original value when it has invalid characters, so validation can reject it
    Transform(({ value }) =>
      typeof value === 'string' ? (normalizePhoneBR(value.trim()) ?? value) : value,
    ),
    IsString({ message: 'O telefone deve ser um texto' }),
    IsNotEmpty({ message: 'O telefone é obrigatório' }),
    ValidateBy(
      {
        name: 'isPhoneBR',
        validator: {
          validate: (value: unknown) => typeof value === 'string' && isValidPhoneBR(value),
        },
      },
      {
        message: ({ value }) =>
          typeof value === 'string' && /\D/.test(value)
            ? 'Telefone com caracteres inválidos'
            : 'Telefone inválido. Informe DDD e número, ex.: (11) 98765-4321',
      },
    ),
  );
}
