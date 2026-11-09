import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../db/schema';

export const ROLES_KEY = 'roles';

/** Restricts the route to the given roles. Enforced by the roles guard. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
