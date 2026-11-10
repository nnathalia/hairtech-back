import type { Request } from 'express';
import type { UserRole } from '../../db/schema';

/** Claims we put in the login token */
export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  /** users.session_version when the token was issued */
  sessionVersion: number;
}

/** The authenticated user, as the JWT guard puts it in request.user */
export interface SessionUser extends JwtPayload {
  /** Unique id of this login token (one per device), used by logout */
  jti: string;
  /** When the token expires (seconds since epoch) */
  exp: number;
}

export type AuthenticatedRequest = Request & { user?: SessionUser };
