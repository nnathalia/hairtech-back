import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SQL } from 'drizzle-orm';
import type { AccessTokenService } from '../access-token/access-token.service';
import { collectAuditNotes } from '../audit/audit-notes';
import type { DrizzleDB } from '../db/database.constants';
import type { AccountMailService } from '../mail/account-mail.service';
import type { User } from '../db/schema';
import type { ProfessionalResponseDto } from '../professional/dto/professional-response.dto';
import type { ProfessionalService } from '../professional/professional.service';
import type { UpdateUserDto } from './dto/update-user.dto';
import { toUserResponse } from './dto/user-response.dto';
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
  passwordSetAt: new Date('2026-11-01T12:00:00Z'),
};
const KENJI: User = {
  ...ANA,
  id: 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c',
  name: 'Kenji Kishimoto',
  email: 'kenji.kishimoto@exemplo.com',
  role: 'PROFESSIONAL',
};
const KENJI_PROFILE: ProfessionalResponseDto = {
  id: 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a',
  specialties: [{ id: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f', name: 'Colorista' }],
  workDays: ['MONDAY'],
  workSchedule: [
    {
      dayOfWeek: 'MONDAY',
      dayName: 'Segunda-feira',
      dayShortName: 'Seg',
      defaultTimeRanges: [{ startTime: '08:00', endTime: '18:00' }],
      customHours: false,
      timeRanges: [{ startTime: '08:00', endTime: '18:00' }],
      startTime: '08:00',
      endTime: '18:00',
    },
  ],
};
const SPECIALTY_ID = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';

describe('toUserResponse', () => {
  it('reports the first access as pending while the user has not set a password', () => {
    expect(toUserResponse({ ...ANA, passwordSetAt: null }).firstAccessPending).toBe(true);
  });

  it('reports the first access as done once the user has set a password', () => {
    expect(toUserResponse(ANA).firstAccessPending).toBe(false);
  });
});

describe('UserService.findAll', () => {
  // Every builder call of the list query (orderBy, limit, offset...), with its arguments
  let calls: { key: string; args: unknown[] }[];
  let rows: User[];
  let total: number;
  const findByUserIds = jest.fn();
  let service: UserService;

  beforeEach(() => {
    calls = [];
    findByUserIds
      .mockReset()
      .mockImplementation((ids: string[]) =>
        Promise.resolve(new Map(ids.map((userId) => [userId, KENJI_PROFILE]))),
      );
    const query: Record<string, unknown> = {};
    for (const key of ['from', 'orderBy', 'limit', 'offset']) {
      query[key] = (...args: unknown[]) => {
        calls.push({ key, args });
        return key === 'offset' ? Promise.resolve(rows) : query;
      };
    }
    const db = { select: () => query, $count: () => Promise.resolve(total) };
    service = new UserService(
      db as unknown as DrizzleDB,
      {} as AccessTokenService,
      new ConfigService({}),
      { findByUserIds } as unknown as ProfessionalService,
      {} as AccountMailService,
    );
  });

  it('returns the page with the total of users in meta', async () => {
    rows = [ANA, KENJI];
    total = 45;

    const result = await service.findAll({ page: 3, limit: 20 });

    expect(calls).toContainEqual({ key: 'limit', args: [20] });
    expect(calls).toContainEqual({ key: 'offset', args: [40] });
    expect(result.meta).toEqual({ page: 3, limit: 20, total: 45, totalPages: 3 });
    expect(result.data.map((u) => u.name)).toEqual(['Ana Souza', 'Kenji Kishimoto']);
  });

  it("loads the professional profile only for the page's professionals", async () => {
    rows = [ANA, KENJI];
    total = 2;

    const result = await service.findAll({ page: 1, limit: 20 });

    expect(findByUserIds).toHaveBeenCalledWith([KENJI.id]);
    expect(result.data[0].professional).toBeNull();
    expect(result.data[1].professional).toEqual(KENJI_PROFILE);
  });

  it('returns an empty page past the last one', async () => {
    rows = [];
    total = 2;

    await expect(service.findAll({ page: 2, limit: 20 })).resolves.toEqual({
      data: [],
      meta: { page: 2, limit: 20, total: 2, totalPages: 1 },
    });
  });
});

describe('UserService.update', () => {
  let service: UserService;
  let saved: Record<string, unknown> | undefined;
  let updateError: unknown;
  const revokeAll = jest.fn();
  const updateProfessional = jest.fn();
  const createProfessional = jest.fn();
  const hasProfile = jest.fn();
  const assertSpecialtiesExist = jest.fn();
  // Rows of the upcoming appointments query (RN38), resolved by its last call (orderBy)
  const upcomingAppointments = jest.fn();

  beforeEach(() => {
    saved = undefined;
    updateError = undefined;
    revokeAll.mockReset();
    upcomingAppointments.mockReset().mockResolvedValue([]);
    updateProfessional.mockReset();
    createProfessional.mockReset();
    hasProfile.mockReset().mockResolvedValue(false);
    assertSpecialtiesExist.mockReset().mockResolvedValue(undefined);

    // db.update(users).set(changes).where(...).returning(), inside db.transaction(...)
    const db: Record<string, unknown> = {
      transaction: (work: (tx: unknown) => Promise<unknown>) => work(db),
      // db.select(...).from(appointments).innerJoin(...)x3.where(...).orderBy(...)
      select: () => {
        const query: Record<string, unknown> = {
          from: () => query,
          innerJoin: () => query,
          where: () => query,
          orderBy: upcomingAppointments,
        };
        return query;
      },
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
    };

    service = new UserService(
      db as unknown as DrizzleDB,
      { revokeAll } as unknown as AccessTokenService,
      new ConfigService({ APP_TIME_ZONE: 'America/Sao_Paulo' }),
      {
        update: updateProfessional,
        create: createProfessional,
        hasProfile,
        assertSpecialtiesExist,
        // Every professional asked for has Kenji's profile
        findByUserIds: (ids: string[]) =>
          Promise.resolve(new Map(ids.map((userId) => [userId, KENJI_PROFILE]))),
      } as unknown as ProfessionalService,
      {} as AccountMailService,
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
      firstAccessPending: false,
      professional: null,
    });
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('never returns the password hash', async () => {
    const result = await service.update(ANA.id, { name: 'Ana Souza Lima' }, ADMIN_ID);
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('never changes the password, even if one slips through (RN03)', async () => {
    const dto = { name: 'Ana Souza Lima', password: 'Tesoura2027' } as UpdateUserDto;
    await service.update(ANA.id, dto, ADMIN_ID);
    expect(saved).toEqual({ name: 'Ana Souza Lima' });
    expect(revokeAll).not.toHaveBeenCalled();
  });

  it('deactivates the user, signs them out and revokes pending tokens', async () => {
    const result = await service.update(ANA.id, { active: false }, ADMIN_ID);

    expect(result.active).toBe(false);
    // session_version + 1: login tokens issued before stop working
    expect(saved?.sessionVersion).toBeInstanceOf(SQL);
    expect(revokeAll).toHaveBeenCalledWith(ANA.id);
    // Only professionals have appointments to check
    expect(upcomingAppointments).not.toHaveBeenCalled();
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

  it('lets an admin edit their own name and e-mail', async () => {
    await expect(
      service.update(ADMIN_ID, { name: 'Administrador', email: 'admin@exemplo.com' }, ADMIN_ID),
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
    updateError = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'users_email_unique',
    });
    await expect(service.update(ANA.id, { email: 'novo@exemplo.com' }, ADMIN_ID)).rejects.toThrow(
      new ConflictException('E-mail já cadastrado'),
    );
  });

  it('does not blame the e-mail for another duplicate (e.g. the same work day saved twice)', async () => {
    updateError = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'work_schedules_professional_day_unique',
    });
    await expect(service.update(ANA.id, { name: 'Ana Lima' }, ADMIN_ID)).rejects.toThrow(
      new ConflictException(
        'Os dados foram alterados por outra pessoa ao mesmo tempo. Tente de novo',
      ),
    );
  });

  describe('professional profile', () => {
    beforeEach(() => {
      jest.spyOn(service, 'findById').mockResolvedValue(KENJI);
    });

    it('replaces the lists that were sent, without touching the user fields', async () => {
      const professional = { specialtyIds: [SPECIALTY_ID] };

      const result = await service.update(KENJI.id, { professional }, ADMIN_ID);

      expect(assertSpecialtiesExist).toHaveBeenCalledWith([SPECIALTY_ID]);
      expect(updateProfessional).toHaveBeenCalledWith(expect.anything(), KENJI.id, professional);
      expect(saved).toBeUndefined();
      expect(result.professional).toEqual(KENJI_PROFILE);
    });

    it('rejects specialties and work days for a user that is not a professional', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue(ANA);
      await expect(
        service.update(ANA.id, { professional: { workDays: ['MONDAY'] } }, ADMIN_ID),
      ).rejects.toThrow(
        new BadRequestException(
          'Especialidades e dias de atendimento são só para usuários com perfil Profissional',
        ),
      );
      expect(updateProfessional).not.toHaveBeenCalled();
    });

    it('treats an empty professional object as no change', async () => {
      await expect(service.update(KENJI.id, { professional: {} }, ADMIN_ID)).rejects.toThrow(
        new BadRequestException('Informe ao menos um campo para atualizar'),
      );
    });

    it('does not deactivate a professional with upcoming appointments, listing them (RN38)', async () => {
      upcomingAppointments.mockResolvedValue([
        {
          id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
          date: '2026-12-07',
          startTime: '09:00:00',
          status: 'CONFIRMED',
          customer: { name: 'Mariana Costa' },
          service: { name: 'Corte Feminino' },
        },
        {
          id: '4e8a2c6f-9b1d-4f3a-8c5e-7d9b1f3a5c7e',
          date: '2026-12-08',
          startTime: '14:30:00',
          status: 'SCHEDULED',
          customer: { name: 'Beatriz Lima' },
          service: { name: 'Coloração completa' },
        },
      ]);

      const error: unknown = await service
        .update(KENJI.id, { active: false }, ADMIN_ID)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getStatus()).toBe(409);
      // The body the client receives: the message with the count, plus the list (HH:MM times)
      expect((error as ConflictException).getResponse()).toEqual({
        message:
          'Este profissional tem 2 agendamentos futuros (Agendado, Confirmado ou Em andamento) ' +
          'e não pode ser inativado. Cancele ou transfira esses agendamentos antes.',
        error: 'Conflict',
        statusCode: 409,
        appointments: [
          {
            id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
            date: '2026-12-07',
            startTime: '09:00',
            status: 'CONFIRMED',
            customer: { name: 'Mariana Costa' },
            service: { name: 'Corte Feminino' },
          },
          {
            id: '4e8a2c6f-9b1d-4f3a-8c5e-7d9b1f3a5c7e',
            date: '2026-12-08',
            startTime: '14:30',
            status: 'SCHEDULED',
            customer: { name: 'Beatriz Lima' },
            service: { name: 'Coloração completa' },
          },
        ],
      });
      expect(saved).toBeUndefined();
      expect(revokeAll).not.toHaveBeenCalled();
    });

    it('uses the singular for a single upcoming appointment', async () => {
      upcomingAppointments.mockResolvedValue([
        {
          id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
          date: '2026-12-07',
          startTime: '09:00:00',
          status: 'IN_PROGRESS',
          customer: { name: 'Mariana Costa' },
          service: { name: 'Corte Feminino' },
        },
      ]);
      await expect(service.update(KENJI.id, { active: false }, ADMIN_ID)).rejects.toMatchObject({
        response: {
          message: expect.stringContaining(
            'Este profissional tem 1 agendamento futuro (',
          ) as string,
          appointments: [expect.objectContaining({ status: 'IN_PROGRESS', startTime: '09:00' })],
        },
      });
    });

    it('deactivates a professional without upcoming appointments', async () => {
      upcomingAppointments.mockResolvedValue([]);
      await service.update(KENJI.id, { active: false }, ADMIN_ID);
      expect(upcomingAppointments).toHaveBeenCalled();
      expect(saved?.active).toBe(false);
    });

    it('does not check appointments when the professional is already inactive', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue({ ...KENJI, active: false });
      await service.update(KENJI.id, { active: false }, ADMIN_ID);
      expect(upcomingAppointments).not.toHaveBeenCalled();
    });

    it('answers 400 when a specialty is deleted while saving', async () => {
      updateProfessional.mockRejectedValue(Object.assign(new Error('fk'), { code: '23503' }));
      await expect(
        service.update(KENJI.id, { professional: { specialtyIds: [SPECIALTY_ID] } }, ADMIN_ID),
      ).rejects.toThrow(
        new BadRequestException('Uma ou mais especialidades informadas não existem'),
      );
    });
  });

  describe('role change (RN31)', () => {
    const PROFESSIONAL_DATA = { specialtyIds: [SPECIALTY_ID], workDays: ['MONDAY' as const] };
    const ONLY_PROFESSIONALS = new BadRequestException(
      'Especialidades e dias de atendimento são só para usuários com perfil Profissional',
    );

    it('changes ADMIN to RECEPTIONIST, signing the user out and auditing both profiles', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue({ ...ANA, role: 'ADMIN' });

      const { result, notes } = await collectAuditNotes(() =>
        service.update(ANA.id, { role: 'RECEPTIONIST' }, ADMIN_ID),
      );

      expect(saved?.role).toBe('RECEPTIONIST');
      // session_version + 1: login tokens issued with the old role stop working
      expect(saved?.sessionVersion).toBeInstanceOf(SQL);
      expect(result).toMatchObject({ role: 'RECEPTIONIST', professional: null });
      expect(notes).toEqual(['Perfil mudou de Administrador para Recepcionista.']);
      // Neither profile is a professional: nothing to check or create
      expect(hasProfile).not.toHaveBeenCalled();
      expect(upcomingAppointments).not.toHaveBeenCalled();
      expect(revokeAll).not.toHaveBeenCalled();
    });

    it('changes RECEPTIONIST to ADMIN', async () => {
      const { result, notes } = await collectAuditNotes(() =>
        service.update(ANA.id, { role: 'ADMIN' }, ADMIN_ID),
      );
      expect(saved).toEqual({ role: 'ADMIN', sessionVersion: expect.any(SQL) });
      expect(result.role).toBe('ADMIN');
      expect(notes).toEqual(['Perfil mudou de Recepcionista para Administrador.']);
    });

    it('treats the current role as no change (not even the session)', async () => {
      const { result, notes } = await collectAuditNotes(() =>
        service.update(ANA.id, { role: 'RECEPTIONIST' }, ADMIN_ID),
      );
      expect(saved).toBeUndefined();
      expect(result.role).toBe('RECEPTIONIST');
      expect(notes).toEqual([]);
    });

    it('does not let an admin change their own role', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue({ ...ANA, id: ADMIN_ID, role: 'ADMIN' });
      await expect(service.update(ADMIN_ID, { role: 'RECEPTIONIST' }, ADMIN_ID)).rejects.toThrow(
        new BadRequestException('Você não pode alterar o seu próprio perfil de acesso'),
      );
      expect(saved).toBeUndefined();
    });

    it('lets an admin send their own current role along with other fields', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue({ ...ANA, id: ADMIN_ID, role: 'ADMIN' });
      await service.update(ADMIN_ID, { name: 'Ana Souza Lima', role: 'ADMIN' }, ADMIN_ID);
      expect(saved).toEqual({ name: 'Ana Souza Lima' });
    });

    it('requires the professional data to turn someone who never was one into a professional', async () => {
      await expect(service.update(ANA.id, { role: 'PROFESSIONAL' }, ADMIN_ID)).rejects.toThrow(
        new BadRequestException(
          'Para mudar o perfil para Profissional, informe as especialidades e os dias de ' +
            'atendimento (campo professional, com specialtyIds e workDays)',
        ),
      );
      await expect(
        service.update(
          ANA.id,
          { role: 'PROFESSIONAL', professional: { specialtyIds: [SPECIALTY_ID] } },
          ADMIN_ID,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(hasProfile).toHaveBeenCalledWith(ANA.id);
      expect(saved).toBeUndefined();
      expect(createProfessional).not.toHaveBeenCalled();
    });

    it('creates the professional profile in the same transaction as the new role', async () => {
      const { result, notes } = await collectAuditNotes(() =>
        service.update(ANA.id, { role: 'PROFESSIONAL', professional: PROFESSIONAL_DATA }, ADMIN_ID),
      );

      expect(assertSpecialtiesExist).toHaveBeenCalledWith([SPECIALTY_ID]);
      expect(saved).toEqual({ role: 'PROFESSIONAL', sessionVersion: expect.any(SQL) });
      expect(createProfessional).toHaveBeenCalledWith(expect.anything(), ANA.id, PROFESSIONAL_DATA);
      expect(updateProfessional).not.toHaveBeenCalled();
      expect(result).toMatchObject({ role: 'PROFESSIONAL', professional: KENJI_PROFILE });
      expect(notes).toEqual(['Perfil mudou de Recepcionista para Profissional.']);
    });

    it('reuses the profile from before when the user was a professional already', async () => {
      hasProfile.mockResolvedValue(true);

      const result = await service.update(ANA.id, { role: 'PROFESSIONAL' }, ADMIN_ID);

      expect(saved?.role).toBe('PROFESSIONAL');
      expect(createProfessional).not.toHaveBeenCalled();
      expect(updateProfessional).not.toHaveBeenCalled();
      expect(result.professional).toEqual(KENJI_PROFILE);
    });

    it('applies the professional data sent when reusing the profile from before', async () => {
      hasProfile.mockResolvedValue(true);
      const professional = { workDays: ['FRIDAY' as const] };

      await service.update(ANA.id, { role: 'PROFESSIONAL', professional }, ADMIN_ID);

      expect(createProfessional).not.toHaveBeenCalled();
      expect(updateProfessional).toHaveBeenCalledWith(expect.anything(), ANA.id, professional);
    });

    it('does not let a professional with upcoming appointments change role (RN38)', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue(KENJI);
      upcomingAppointments.mockResolvedValue([
        {
          id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
          date: '2026-12-07',
          startTime: '09:00:00',
          status: 'CONFIRMED',
          customer: { name: 'Mariana Costa' },
          service: { name: 'Corte Feminino' },
        },
      ]);

      // Same 409 as deactivating, with the list of appointments, saying what was attempted
      await expect(
        service.update(KENJI.id, { role: 'RECEPTIONIST' }, ADMIN_ID),
      ).rejects.toMatchObject({
        response: {
          message:
            'Este profissional tem 1 agendamento futuro (Agendado, Confirmado ou Em andamento) ' +
            'e não pode deixar o perfil Profissional. Cancele ou transfira esses agendamentos antes.',
          statusCode: 409,
          appointments: [
            expect.objectContaining({
              id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
              startTime: '09:00',
            }),
          ],
        },
      });
      expect(saved).toBeUndefined();
    });

    it('changes a professional without upcoming appointments, keeping the profile row', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue(KENJI);

      const { result, notes } = await collectAuditNotes(() =>
        service.update(KENJI.id, { role: 'RECEPTIONIST' }, ADMIN_ID),
      );

      expect(upcomingAppointments).toHaveBeenCalled();
      expect(saved).toEqual({ role: 'RECEPTIONIST', sessionVersion: expect.any(SQL) });
      // Nothing is deleted: past appointments still point to the profile
      expect(updateProfessional).not.toHaveBeenCalled();
      expect(createProfessional).not.toHaveBeenCalled();
      expect(result).toMatchObject({ role: 'RECEPTIONIST', professional: null });
      expect(notes).toEqual(['Perfil mudou de Profissional para Recepcionista.']);
    });

    it('rejects professional data when the final role is not PROFESSIONAL', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue(KENJI);
      await expect(
        service.update(
          KENJI.id,
          { role: 'RECEPTIONIST', professional: { workDays: ['MONDAY'] } },
          ADMIN_ID,
        ),
      ).rejects.toThrow(ONLY_PROFESSIONALS);
      jest.spyOn(service, 'findById').mockResolvedValue(ANA);
      await expect(
        service.update(ANA.id, { role: 'ADMIN', professional: {} }, ADMIN_ID),
      ).rejects.toThrow(ONLY_PROFESSIONALS);
      expect(upcomingAppointments).not.toHaveBeenCalled();
      expect(saved).toBeUndefined();
    });
  });
});

describe('UserService.resendFirstAccessLink', () => {
  const PENDING: User = { ...ANA, passwordSetAt: null };
  const generate = jest.fn();
  const sendFirstAccess = jest.fn();
  let service: UserService;

  beforeEach(() => {
    generate.mockReset().mockResolvedValue('novo-token');
    sendFirstAccess.mockReset().mockResolvedValue(undefined);
    service = new UserService(
      {} as DrizzleDB,
      { generate } as unknown as AccessTokenService,
      new ConfigService({}),
      {} as ProfessionalService,
      { sendFirstAccess } as unknown as AccountMailService,
    );
    jest.spyOn(service, 'findById').mockResolvedValue(PENDING);
  });

  it('generates a new first-access token (invalidating the old one) and e-mails it', async () => {
    await service.resendFirstAccessLink(ANA.id);
    expect(generate).toHaveBeenCalledWith(ANA.id, 'FIRST_ACCESS');
    expect(sendFirstAccess).toHaveBeenCalledWith(PENDING, 'novo-token');
  });

  it('answers 404 for a user that does not exist', async () => {
    jest.spyOn(service, 'findById').mockResolvedValue(null);
    await expect(service.resendFirstAccessLink(ANA.id)).rejects.toThrow(NotFoundException);
    expect(generate).not.toHaveBeenCalled();
  });

  it('refuses an inactive user', async () => {
    jest.spyOn(service, 'findById').mockResolvedValue({ ...PENDING, active: false });
    await expect(service.resendFirstAccessLink(ANA.id)).rejects.toThrow(
      new ConflictException(
        'Usuário inativo. Ative o usuário antes de reenviar o link de primeiro acesso.',
      ),
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it('refuses a user who already set a password', async () => {
    jest.spyOn(service, 'findById').mockResolvedValue(ANA);
    await expect(service.resendFirstAccessLink(ANA.id)).rejects.toThrow(
      new ConflictException(
        'Este usuário já definiu a senha. Para trocá-la, ele pode usar "Esqueci minha senha".',
      ),
    );
    expect(generate).not.toHaveBeenCalled();
  });

  it('answers 503 when the e-mail cannot be sent (the route transaction keeps the old link)', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    sendFirstAccess.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(service.resendFirstAccessLink(ANA.id)).rejects.toThrow(
      new ServiceUnavailableException(
        'Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.',
      ),
    );
  });
});
