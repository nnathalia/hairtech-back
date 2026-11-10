import { applyDecorators } from '@nestjs/common';
import { ValidateBy } from 'class-validator';

const MIN_DATE = '1900-01-01';

/** True for a real calendar date in YYYY-MM-DD (rejects 2026-02-30, 2026-13-01...). */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Birth date in YYYY-MM-DD, between 1900-01-01 and today. */
export function IsBirthDate(): PropertyDecorator {
  return applyDecorators(
    ValidateBy(
      {
        name: 'isBirthDate',
        validator: {
          validate: (value: unknown) => {
            if (typeof value !== 'string' || !isCalendarDate(value)) return false;
            const today = new Date().toISOString().slice(0, 10);
            return value >= MIN_DATE && value <= today;
          },
        },
      },
      {
        message: ({ value }) =>
          typeof value === 'string' && isCalendarDate(value)
            ? 'A data de nascimento não pode ser no futuro nem antes de 1900'
            : 'Data de nascimento inválida. Use o formato AAAA-MM-DD',
      },
    ),
  );
}
