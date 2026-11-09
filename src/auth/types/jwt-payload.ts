import type { Request } from 'express';
import type { UserRole } from '../../db/schema';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user?: JwtPayload };
