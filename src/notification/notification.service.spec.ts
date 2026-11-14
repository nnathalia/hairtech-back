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
  message: 'Mariana Costa — Coloração completa, 20/11/2026 às 14:00.',
  ...changes,
});

describe('NotificationService.notifyProfessionals', () => {
  let inserted: unknown[] | undefined;
  let lookups: number;

  const db = {
    select: () => ({
      from: () => ({
        where: () => {
          lookups++;
          return Promise.resolve([{ id: KENJI_PROFILE, userId: KENJI_USER }]);
        },
      }),
    }),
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
  });

  it("creates the notification for the professional's user", async () => {
    await service.notifyProfessionals([draft()], RECEPTIONIST);
    expect(inserted).toEqual([
      {
        userId: KENJI_USER,
        type: 'INFO',
        title: 'Novo agendamento',
        message: 'Mariana Costa — Coloração completa, 20/11/2026 às 14:00.',
      },
    ]);
  });

  it('does not notify the user who made the change', async () => {
    await service.notifyProfessionals([draft()], KENJI_USER);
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

describe('NotificationListener', () => {
  it('logs a failure instead of breaking the appointment flow', async () => {
    const listener = new NotificationListener({
      notifyProfessionals: () => Promise.reject(new Error('banco fora do ar')),
    } as unknown as NotificationService);
    const logError = jest.spyOn(listener['logger'], 'error').mockImplementation(() => undefined);

    await expect(
      listener.onStatusChanged({
        appointment: {
          professional: { id: KENJI_PROFILE, name: 'Kenji Kishimoto' },
          customer: { id: 'c1', name: 'Mariana Costa', phone: '11987654321' },
          service: { id: 's1', name: 'Coloração completa' },
          date: '2026-11-20',
          startTime: '14:00',
        } as never,
        from: 'SCHEDULED',
        to: 'CANCELED',
        actorUserId: RECEPTIONIST,
      }),
    ).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledTimes(1);
    // The log carries only the event name, never customer data
    expect(JSON.stringify(logError.mock.calls)).not.toContain('Mariana');
  });
});
