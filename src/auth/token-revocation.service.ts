import { Inject, Injectable } from '@nestjs/common';
import { eq, lt } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { revokedTokens } from '../db/schema';

/** Keeps the list of login tokens ended by logout (see revoked_tokens). */
@Injectable()
export class TokenRevocationService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async isRevoked(jti: string): Promise<boolean> {
    const [row] = await this.db
      .select({ jti: revokedTokens.jti })
      .from(revokedTokens)
      .where(eq(revokedTokens.jti, jti))
      .limit(1);
    return !!row;
  }

  /** Ends one login token. Logging out twice with the same token is harmless. */
  async revoke(jti: string, userId: string, expiresAt: Date): Promise<void> {
    await this.db
      .insert(revokedTokens)
      .values({ jti, userId, expiresAt })
      .onConflictDoNothing({ target: revokedTokens.jti });

    // Expired tokens are rejected anyway, so their rows are no longer needed
    await this.db.delete(revokedTokens).where(lt(revokedTokens.expiresAt, new Date()));
  }
}
