import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { accessTokens } from '../db/schema';
import type { TokenType } from '../db/schema';

/** How long each token works after it's generated (RF03: 24 hours; RF04/RN04: 30 minutes). */
const TOKEN_TTL_MS: Record<TokenType, number> = {
  FIRST_ACCESS: 24 * 60 * 60 * 1000, // 24 hours
  PASSWORD_RESET: 30 * 60 * 1000, // 30 minutes
};

@Injectable()
export class AccessTokenService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /** Generates a new token and invalidates pending ones of the same type. Returns the raw token. */
  async generate(userId: string, type: TokenType): Promise<string> {
    await this.db
      .update(accessTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(accessTokens.userId, userId),
          eq(accessTokens.type, type),
          isNull(accessTokens.usedAt),
        ),
      );

    const token = randomBytes(32).toString('hex');

    await this.db.insert(accessTokens).values({
      userId,
      type,
      tokenHash: this.hashToken(token),
      expiresAt: new Date(Date.now() + TOKEN_TTL_MS[type]),
    });

    return token;
  }

  /**
   * Whether a token of this type was generated for the user in the last `minutes`, used or
   * not. Compared with the database clock, the same one that fills created_at.
   */
  async generatedWithin(userId: string, type: TokenType, minutes: number): Promise<boolean> {
    const [row] = await this.db
      .select({ id: accessTokens.id })
      .from(accessTokens)
      .where(
        and(
          eq(accessTokens.userId, userId),
          eq(accessTokens.type, type),
          gt(accessTokens.createdAt, sql`now() - make_interval(mins => ${minutes})`),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  /** Marks the token as used and returns the user id. Fails if invalid, expired or already used. */
  async consume(token: string, type: TokenType): Promise<string> {
    const [record] = await this.db
      .update(accessTokens)
      .set({ usedAt: new Date() })
      .where(this.validTokenCondition(token, type))
      .returning({ userId: accessTokens.userId });

    if (!record) {
      throw new BadRequestException('Token inválido ou expirado');
    }

    return record.userId;
  }

  /** Invalidates every pending token of the user (e.g. when the user is deactivated). */
  async revokeAll(userId: string): Promise<void> {
    await this.db
      .update(accessTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(accessTokens.userId, userId), isNull(accessTokens.usedAt)));
  }

  private validTokenCondition(token: string, type: TokenType) {
    return and(
      eq(accessTokens.tokenHash, this.hashToken(token)),
      eq(accessTokens.type, type),
      isNull(accessTokens.usedAt),
      gt(accessTokens.expiresAt, new Date()),
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
