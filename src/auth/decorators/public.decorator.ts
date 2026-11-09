import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Marks the route as public: the JWT guard skips authentication. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
