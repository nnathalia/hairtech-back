import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { compare } from 'bcryptjs';
import { SQL } from 'drizzle-orm';
import type { AccessTokenService } from '../access-token/access-token.service';
import type { DrizzleDB } from '../db/database.constants';
import type { User } from '../db/schema';
import { UserService } from './user.service';

const ADMIN_ID = '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f';
const ANA: User = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Ana Souza',
  email: 'ana.souza@exemplo.com',
  passwordHash: 'hash-antigo',
  role: 'RECEPTIONIST',
  active: true,
  sessionVersion: 0,
};

describe('UserService.update', () => {
  let service: UserService;
  let saved: Record<string, unknown> | undefined;
  let updateError: unknown;
  const revokeAll = jest.fn();

  beforeEach(() => {
    saved = undefined;
    updateError = undefined;
    revokeAll.mockReset();

    // db.update(users).set(changes).where(...).returning()
    const db = {
      update: () => ({
        set: (changes: Record<string, unknown>) => ({
          where: () => ({
            returning: () => {
              if (updateError) return Promise.reject(updateError);
              saved = changes;
              return Promise.resolve([{ ...ANA, ...changes }]);
            },
          }),
        }),
      }),
    } as unknown as DrizzleDB;

    service = new UserService(
      db,
      { revokeAll } as unknown as AccessTokenService,
      new ConfigService(),
    );
    jest.spyOn(service, 'findById').mockResolvedValue(ANA);
    jest.spyOn(service, 'findByEmail').mockResolvedValue(null);
  });

  it('updates only the fields that were sent', async () => {
    const result = await service.update(ANA.id, { name: 'Ana Souza Lima' }, ADMIN_ID);

    expect(saved).toEqual({ name: 'Ana Souza Lima' });
    expect(result).toEqual({
      id: ANA.id,
      name: 'Ana Souza Lima',
      email: ANA.email,
      role: 'RECEPTIONIST',
      active: true,
    });
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('never returns the password hash', async () => {
    const result = await service.update(ANA.id, { password: 'Tesoura#2027' }, ADMIN_ID);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('hashes the new password, signs the user out and revokes pending tokens', async () => {
    await service.update(ANA.id, { password: 'Tesoura#2027' }, ADMIN_ID);

    expect(saved?.passwordHash).not.toBe('Tesoura#2027');
    expect(await compare('Tesoura#2027', String(saved?.passwordHash))).toBe(true);
    // session_version + 1: login tokens issued before stop working
    expect(saved?.sessionVersion).toBeInstanceOf(SQL);
    expect(revokeAll).toHaveBeenCalledWith(ANA.id);
  });

  it('deactivates the user and revokes pending tokens', async () => {
    const result = await service.update(ANA.id, { active: false }, ADMIN_ID);

    expect(result.active).toBe(false);
    expect(saved?.sessionVersion).toBeInstanceOf(SQL);
    expect(revokeAll).toHaveBeenCalledWith(ANA.id);
  });

  it('reactivates the user without revoking tokens', async () => {
    await service.update(ANA.id, { active: true }, ADMIN_ID);
    expect(saved).toEqual({ active: true });
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('rejects a request with no fields', async () => {
    await expect(service.update(ANA.id, {}, ADMIN_ID)).rejects.toThrow(
      new BadRequestException('Informe ao menos um campo para atualizar'),
    );
  });

  it('does not let an admin deactivate their own account', async () => {
    await expect(service.update(ADMIN_ID, { active: false }, ADMIN_ID)).rejects.toThrow(
      new BadRequestException('Você não pode inativar a sua própria conta'),
    );
  });

  it('lets an admin edit their own name, e-mail and password', async () => {
    await expect(
      service.update(ADMIN_ID, { name: 'Administrador', password: 'Tesoura#2027' }, ADMIN_ID),
    ).resolves.toBeDefined();
  });

  it('answers 404 when the user does not exist', async () => {
    jest.spyOn(service, 'findById').mockResolvedValue(null);
    await expect(service.update(ANA.id, { name: 'Ana' }, ADMIN_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('answers 409 when the e-mail belongs to another user', async () => {
    jest.spyOn(service, 'findByEmail').mockResolvedValue({ ...ANA, id: 'outro-id' });
    await expect(service.update(ANA.id, { email: 'admin@exemplo.com' }, ADMIN_ID)).rejects.toThrow(
      new ConflictException('E-mail já cadastrado'),
    );
  });

  it('accepts the user keeping their own e-mail', async () => {
    jest.spyOn(service, 'findByEmail').mockResolvedValue(ANA);
    await expect(service.update(ANA.id, { email: ANA.email }, ADMIN_ID)).resolves.toBeDefined();
  });

  it('answers 409 when another request takes the e-mail first', async () => {
    updateError = Object.assign(new Error('duplicate key'), { code: '23505' });
    await expect(service.update(ANA.id, { email: 'novo@exemplo.com' }, ADMIN_ID)).rejects.toThrow(
      new ConflictException('E-mail já cadastrado'),
    );
  });
});
