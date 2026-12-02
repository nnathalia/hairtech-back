import { ValidateBy, ValidationOptions } from 'class-validator';

export const FIELDS_DO_NOT_MATCH_MESSAGE = 'As senhas não conferem';

/**
 * The value must be exactly equal to another field of the same body, e.g. a password
 * confirmation: `@MatchesField('password') confirmPassword`. Default message: "As senhas não
 * conferem" (pass `message` to reuse it for other fields).
 *
 * An absent or empty value passes here, so the DTO's own @IsNotEmpty answers with a single
 * "obrigatório" message instead of two.
 */
export function MatchesField(field: string, options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'matchesField',
      constraints: [field],
      validator: {
        validate: (value: unknown, args) => {
          if (value === undefined || value === null || value === '') return true;
          const body = args?.object as Record<string, unknown> | undefined;
          return value === body?.[field];
        },
      },
    },
    { message: FIELDS_DO_NOT_MATCH_MESSAGE, ...options },
  );
}
