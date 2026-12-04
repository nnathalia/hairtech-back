import type { DrizzleDB } from '../db/database.constants';
import type { NotificationDraft } from './notification-messages';
import { NotificationListener } from './notification.listener';
import { NotificationService } from './notification.service';

const KENJI_PROFILE = 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a';
const KENJI_USER = 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c';
const RECEPTIONIST = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const draft = (changes: Partial<NotificationDraft> = {}): NotificationDraft => ({
  professionalId: KENJI_PROFILE,
  type: 'INFO',
  title: 'Novo agendamento',
  message: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00.',
  ...changes,
});

let inserted: unknown[] | undefined;
let lookups: number;
// What the lookup (professional profiles or staff users) finds
let found: unknown[];

const where = () => {
  lookups++;
  return Promise.resolve(found);
};
const db = {
  // Professional profiles join their users (role); staff users are read straight
  select: () => ({ from: () => ({ where, innerJoin: () => ({ where }) }) }),
  insert: () => ({
    values: (rows: unknown[]) => {
      inserted = rows;
      return Promise.resolve();
    },
  }),
} as unknown as DrizzleDB;
const service = new NotificationService(db);

beforeEach(() => {
  inserted = undefined;
  lookups = 0;
  found = [{ id: KENJI_PROFILE, userId: KENJI_USER, role: 'PROFESSIONAL' }];
});

describe('NotificationService.notifyProfessionals', () => {
  it("creates the notification for the professional's user", async () => {
    await service.notifyProfessionals([draft()], RECEPTIONIST);
    expect(inserted).toEqual([
      {
        userId: KENJI_USER,
        type: 'INFO',
        title: 'Novo agendamento',
        message: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00.',
      },
    ]);
  });

  it('does not notify the user who made the change', async () => {
    await service.notifyProfessionals([draft()], KENJI_USER);
    expect(inserted).toBeUndefined();
  });

  it('skips an ex-professional: the profile row stays, but the role decides', async () => {
    found = [{ id: KENJI_PROFILE, userId: KENJI_USER, role: 'RECEPTIONIST' }];
    await service.notifyProfessionals([draft()], RECEPTIONIST);
    expect(inserted).toBeUndefined();
  });

  it('skips professional profiles that no longer exist', async () => {
    await service.notifyProfessionals([draft({ professionalId: 'apagado' })], RECEPTIONIST);
    expect(inserted).toBeUndefined();
  });

  it('cuts a message longer than the column', async () => {
    await service.notifyProfessionals([draft({ message: 'a'.repeat(400) })], RECEPTIONIST);
    expect((inserted as { message: string }[])[0].message).toHaveLength(255);
  });

  it('does not touch the database when there is nothing to notify', async () => {
    await service.notifyProfessionals([], RECEPTIONIST);
    expect(lookups).toBe(0);
  });
});

describe('NotificationService.notifyStaff (RN19)', () => {
  const ADMIN = '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f';
  const staffDraft = {
    type: 'SUCCESS' as const,
    title: 'Atendimento concluído',
    message: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00, com Kenji Kishimoto.',
  };

  it('creates the notification for every active admin and receptionist found', async () => {
    found = [{ id: ADMIN }, { id: RECEPTIONIST }];
    await service.notifyStaff([staffDraft], KENJI_USER);
    expect(inserted).toEqual([
      { userId: ADMIN, ...staffDraft },
      { userId: RECEPTIONIST, ...staffDraft },
    ]);
  });

  it('creates nothing when there is no staff to tell', async () => {
    found = [];
    await service.notifyStaff([staffDraft], KENJI_USER);
    expect(inserted).toBeUndefined();
  });

  it('does not touch the database when there is nothing to notify', async () => {
    await service.notifyStaff([], KENJI_USER);
    expect(lookups).toBe(0);
  });
});

describe('NotificationListener', () => {
  const event = (changes: Record<string, unknown> = {}) =>
    ({
      appointment: {
        professional: { id: KENJI_PROFILE, name: 'Kenji Kishimoto' },
        customer: { id: 'c1', name: 'Mariana Costa', phone: '11987654321' },
        service: { id: 's1', name: 'Coloração completa' },
        date: '2026-11-20',
        startTime: '14:00',
      },
      from: 'SCHEDULED',
      to: 'CANCELED',
      actorUserId: RECEPTIONIST,
      actorRole: 'RECEPTIONIST',
      ...changes,
    }) as never;

  it('logs a failure instead of breaking the appointment flow', async () => {
    const listener = new NotificationListener({
      notifyProfessionals: () => Promise.reject(new Error('banco fora do ar')),
      notifyStaff: () => Promise.resolve(),
    } as unknown as NotificationService);
    const logError = jest.spyOn(listener['logger'], 'error').mockImplementation(() => undefined);

    await expect(listener.onStatusChanged(event())).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledTimes(1);
    // The log carries only the event name, never customer data
    expect(JSON.stringify(logError.mock.calls)).not.toContain('Mariana');
  });

  it('tells staff when a professional completes, even if the professional part fails', async () => {
    const notifyStaff = jest.fn().mockResolvedValue(undefined);
    const listener = new NotificationListener({
      notifyProfessionals: () => Promise.reject(new Error('banco fora do ar')),
      notifyStaff,
    } as unknown as NotificationService);
    jest.spyOn(listener['logger'], 'error').mockImplementation(() => undefined);

    await listener.onStatusChanged(
      event({
        from: 'IN_PROGRESS',
        to: 'COMPLETED',
        actorUserId: KENJI_USER,
        actorRole: 'PROFESSIONAL',
      }),
    );

    expect(notifyStaff).toHaveBeenCalledWith(
      [expect.objectContaining({ title: 'Atendimento concluído' })],
      KENJI_USER,
    );
  });
});
