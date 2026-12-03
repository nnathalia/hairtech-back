import { HttpException, HttpStatus } from '@nestjs/common';
import { hashSync } from 'bcrypt';
import {
  MAX_PENDING_PASSWORD_OPERATIONS,
  PASSWORD_BUSY_MESSAGE,
  hashPassword,
  limited,
  pendingPasswordOperations,
  verifyPassword,
} from './password-hasher';

/** A promise the test resolves or rejects when it wants. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('password-hasher', () => {
  it('hashes with the project cost and verifies the password', async () => {
    const passwordHash = await hashPassword('Cabelo@2026');

    expect(passwordHash).toMatch(/^\$2b\$12\$/);
    await expect(verifyPassword('Cabelo@2026', passwordHash)).resolves.toBe(true);
    await expect(verifyPassword('cabelo@2026', passwordHash)).resolves.toBe(false);
  }, 15_000);

  it('accepts the $2a$ hashes saved by bcryptjs before the switch to the native bcrypt', async () => {
    // For passwords under 255 bytes $2a$ and $2b$ give the same hash; only the prefix differs
    const legacyHash = hashSync('Cabelo@2026', 4).replace(/^\$2b\$/, '$2a$');

    await expect(verifyPassword('Cabelo@2026', legacyHash)).resolves.toBe(true);
    await expect(verifyPassword('Outra@2026', legacyHash)).resolves.toBe(false);
  });

  describe('limit of operations in line', () => {
    it(`answers 429 when ${MAX_PENDING_PASSWORD_OPERATIONS} are already running or waiting`, async () => {
      const gate = deferred();
      const running = Array.from({ length: MAX_PENDING_PASSWORD_OPERATIONS }, () =>
        limited(() => gate.promise),
      );
      expect(pendingPasswordOperations()).toBe(MAX_PENDING_PASSWORD_OPERATIONS);

      const refused = limited(() => Promise.resolve('não deveria rodar'));
      await expect(refused).rejects.toBeInstanceOf(HttpException);
      await expect(refused).rejects.toMatchObject({
        message: PASSWORD_BUSY_MESSAGE,
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      gate.resolve();
      await Promise.all(running);
      expect(pendingPasswordOperations()).toBe(0);
    });

    it('frees the place when an operation finishes, so the next one runs', async () => {
      const gate = deferred();
      const running = Array.from({ length: MAX_PENDING_PASSWORD_OPERATIONS }, () =>
        limited(() => gate.promise),
      );
      gate.resolve();
      await Promise.all(running);

      await expect(limited(() => Promise.resolve('ok'))).resolves.toBe('ok');
    });

    it('frees the place also when the operation fails', async () => {
      const gate = deferred();
      const failing = limited(() => gate.promise);
      expect(pendingPasswordOperations()).toBe(1);

      gate.reject(new Error('falha do bcrypt'));
      await expect(failing).rejects.toThrow('falha do bcrypt');
      expect(pendingPasswordOperations()).toBe(0);
    });
  });
});
