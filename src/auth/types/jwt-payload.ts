import type { Request } from 'express';
import type { UserRole } from '../../db/schema';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  /** users.session_version when the token was issued */
  sessionVersion: number;
}

export type AuthenticatedRequest = Request & { user?: JwtPayload };
