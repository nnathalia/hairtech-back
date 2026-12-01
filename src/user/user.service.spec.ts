import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SQL } from 'drizzle-orm';
import type { AccessTokenService } from '../access-token/access-token.service';
import type { DrizzleDB } from '../db/database.constants';
import type { User } from '../db/schema';
import type { DefaultShiftService } from '../default-shift/default-shift.service';
import type { ProfessionalResponseDto } from '../professional/dto/professional-response.dto';
import type { ProfessionalService } from '../professional/professional.service';
import type { UpdateUserDto } from './dto/update-user.dto';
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
      defaultShift: {
        id: '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c',
        name: 'Integral',
        startTime: '08:00',
        endTime: '18:00',
      },
      customHours: false,
      timeRanges: [{ startTime: '08:00', endTime: '18:00' }],
      startTime: '08:00',
      endTime: '18:00',
    },
  ],
};
const SHIFT_ID = '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c';
const SPECIALTY_ID = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';

describe('UserService.update', () => {
  let service: UserService;
  let saved: Record<string, unknown> | undefined;
  let updateError: unknown;
  const revokeAll = jest.fn();
  const updateProfessional = jest.fn();
  const assertSpecialtiesExist = jest.fn();
  const assertShiftExists = jest.fn();
  const countAppointments = jest.fn();

  beforeEach(() => {
    saved = undefined;
    updateError = undefined;
    revokeAll.mockReset();
    countAppointments.mockReset().mockResolvedValue(0);
    updateProfessional.mockReset();
    assertSpecialtiesExist.mockReset().mockResolvedValue(undefined);
    assertShiftExists.mockReset().mockResolvedValue(undefined);

    // db.update(users).set(changes).where(...).returning(), inside db.transaction(...)
    const db: Record<string, unknown> = {
      transaction: (work: (tx: unknown) => Promise<unknown>) => work(db),
      // Upcoming appointments of a professional (RN38)
      $count: countAppointments,
      // Subquery with the professional profile id (only built, never awaited)
      select: () => ({ from: () => ({ where: () => ({}) }) }),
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
        assertSpecialtiesExist,
        findByUserIds: () => Promise.resolve(new Map([[KENJI.id, KENJI_PROFILE]])),
      } as unknown as ProfessionalService,
      { assertExists: assertShiftExists } as unknown as DefaultShiftService,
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
    expect(countAppointments).not.toHaveBeenCalled();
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
          'Especialidades, dias de atendimento e turno padrão são só para usuários com perfil Profissional',
        ),
      );
      expect(updateProfessional).not.toHaveBeenCalled();
    });

    it('accepts only a new default shift, after checking that it exists', async () => {
      const professional = { defaultShiftId: SHIFT_ID };

      await service.update(KENJI.id, { professional }, ADMIN_ID);

      expect(assertShiftExists).toHaveBeenCalledWith(SHIFT_ID);
      expect(updateProfessional).toHaveBeenCalledWith(expect.anything(), KENJI.id, professional);
    });

    it('does not save when the default shift does not exist', async () => {
      assertShiftExists.mockRejectedValue(
        new BadRequestException('O turno padrão informado não existe'),
      );
      await expect(
        service.update(KENJI.id, { professional: { defaultShiftId: SHIFT_ID } }, ADMIN_ID),
      ).rejects.toThrow('O turno padrão informado não existe');
      expect(updateProfessional).not.toHaveBeenCalled();
    });

    it('treats an empty professional object as no change', async () => {
      await expect(service.update(KENJI.id, { professional: {} }, ADMIN_ID)).rejects.toThrow(
        new BadRequestException('Informe ao menos um campo para atualizar'),
      );
    });

    it('does not deactivate a professional with upcoming appointments (RN38)', async () => {
      countAppointments.mockResolvedValue(2);
      await expect(service.update(KENJI.id, { active: false }, ADMIN_ID)).rejects.toThrow(
        new ConflictException(
          'Este profissional tem 2 agendamentos futuros (Agendado, Confirmado ou Em andamento) ' +
            'e não pode ser inativado. Cancele ou transfira esses agendamentos antes.',
        ),
      );
      expect(saved).toBeUndefined();
      expect(revokeAll).not.toHaveBeenCalled();
    });

    it('deactivates a professional without upcoming appointments', async () => {
      countAppointments.mockResolvedValue(0);
      await service.update(KENJI.id, { active: false }, ADMIN_ID);
      expect(countAppointments).toHaveBeenCalled();
      expect(saved?.active).toBe(false);
    });

    it('does not check appointments when the professional is already inactive', async () => {
      jest.spyOn(service, 'findById').mockResolvedValue({ ...KENJI, active: false });
      await service.update(KENJI.id, { active: false }, ADMIN_ID);
      expect(countAppointments).not.toHaveBeenCalled();
    });

    it('answers 400 when a specialty is deleted while saving', async () => {
      updateProfessional.mockRejectedValue(Object.assign(new Error('fk'), { code: '23503' }));
      await expect(
        service.update(KENJI.id, { professional: { specialtyIds: [SPECIALTY_ID] } }, ADMIN_ID),
      ).rejects.toThrow(
        new BadRequestException(
          'Uma ou mais especialidades ou o turno padrão informados não existem',
        ),
      );
    });
  });
});
