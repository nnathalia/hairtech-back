import type { DrizzleDB } from '../db/database.constants';
import { TokenRevocationService } from './token-revocation.service';

const JTI = '9d2f6c1e-4b8a-4e3f-a7c5-0b1d2e3f4a5b';
const USER_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

describe('TokenRevocationService', () => {
  let calls: string[];
  let inserted: unknown;
  let foundRows: unknown[];

  // Records the order of the queries the service runs
  const db = {
    select: () => ({
      from: () => ({ where: () => ({ limit: () => Promise.resolve(foundRows) }) }),
    }),
    insert: () => ({
      values: (values: unknown) => {
        inserted = values;
        return {
          onConflictDoNothing: () => {
            calls.push('insert (ignora repetido)');
            return Promise.resolve();
          },
        };
      },
    }),
    delete: () => ({
      where: () => {
        calls.push('apaga expirados');
        return Promise.resolve();
      },
    }),
  } as unknown as DrizzleDB;
  const service = new TokenRevocationService(db);

  beforeEach(() => {
    calls = [];
    inserted = undefined;
    foundRows = [];
  });

  it('reports a token as revoked only when its id is on the list', async () => {
    await expect(service.isRevoked(JTI)).resolves.toBe(false);
    foundRows = [{ jti: JTI }];
    await expect(service.isRevoked(JTI)).resolves.toBe(true);
  });

  it('stores the token until it would expire, then cleans up expired rows', async () => {
    const expiresAt = new Date('2026-12-09T12:00:00Z');
    await service.revoke(JTI, USER_ID, expiresAt);

    expect(inserted).toEqual({ jti: JTI, userId: USER_ID, expiresAt });
    expect(calls).toEqual(['insert (ignora repetido)', 'apaga expirados']);
  });
});
