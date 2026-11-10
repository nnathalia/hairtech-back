import { BadRequestException, Param, ParseUUIDPipe } from '@nestjs/common';

/** Route param that must be a UUID (e.g. ":id"). Anything else answers 400 "ID inválido". */
export const UuidParam = (name = 'id'): ParameterDecorator =>
  Param(
    name,
    new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException('ID inválido') }),
  );
