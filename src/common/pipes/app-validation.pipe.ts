import { ValidationPipe, type ValidationError } from '@nestjs/common';

/** What Nest answers when the body is a list or a primitive instead of an object. */
const OBJECT_EXPECTED = 'Validation failed (object is expected)';
export const INVALID_BODY = 'Os dados enviados são inválidos';

/**
 * The app's ValidationPipe (whitelist + transform). The messages go to the screen as they are,
 * so it keeps them readable:
 * - Nest puts the path of a nested field before its message ("professional.Selecione ao menos
 *   uma especialidade", "timeRanges.0.Horário inválido"): here the message goes alone.
 * - The same message repeated by items of a list ("Horário inválido" for two ranges) shows once.
 * - Nest's English message for a body that isn't an object becomes a Portuguese one.
 */
export class AppValidationPipe extends ValidationPipe {
  constructor() {
    super({ whitelist: true, transform: true });
  }

  protected prependConstraintsWithParentProp(
    _parentPath: string,
    error: ValidationError,
  ): ValidationError {
    return error;
  }

  protected flattenValidationErrors(validationErrors: ValidationError[]): string[] {
    const messages = super
      .flattenValidationErrors(validationErrors)
      .map((message) => (message === OBJECT_EXPECTED ? INVALID_BODY : message));
    return [...new Set(messages)];
  }
}
