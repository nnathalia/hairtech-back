import { applyDecorators } from '@nestjs/common';
import { ValidateBy } from 'class-validator';
import { isCalendarDate } from './date-time';

const MIN_DATE = '1900-01-01';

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
