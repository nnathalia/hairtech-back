import { ValidateBy, ValidationOptions } from 'class-validator';

/** Like @MaxLength, but counts UTF-8 bytes (bcrypt silently ignores anything past 72 bytes). */
export function MaxBytes(max: number, options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'maxBytes',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
      },
    },
    options,
  );
}
