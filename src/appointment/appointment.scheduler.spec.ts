import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { collectAuditNotes } from '../audit/audit-notes';
import type { AuditService } from '../audit/audit.service';
import type { SessionUser } from '../auth/types/jwt-payload';
import type { DrizzleDB } from '../db/database.constants';
import { AppointmentEvents } from './appointment.events';
import { AppointmentScheduler } from './appointment.scheduler';
import { AppointmentService } from './appointment.service';
import type { AppointmentResponseDto } from './dto/appointment-response.dto';

const APPOINTMENT_ID = '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f';
const APPOINTMENT: AppointmentResponseDto = {
  id: APPOINTMENT_ID,
  customer: {
    id: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74',
    name: 'Mariana Costa',
    phone: '11987654321',
  },
  service: { id: 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04', name: 'Coloração completa' },
  professional: { id: 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a', name: 'Kenji Kishimoto' },
  date: '2026-12-07',
  startTime: '14:00',
  endTime: '16:00',
  durationMinutes: 120,
  price: 250,
  status: 'IN_PROGRESS',
  notes: null,
};
const ADMIN: SessionUser = {
  sub: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f',
  email: 'admin@exemplo.com',
  role: 'ADMIN',
  sessionVersion: 0,
  jti: 'a',
  exp: 0,
};

describe('automatic start of confirmed appointments (RN40)', () => {
  let service: AppointmentService;
  let started: { id: string }[];
  let updateWhere: unknown;
  let saved: Record<string, unknown> | undefined;
  // The appointment as saved (findRaw)
  let raw: Record<string, unknown>;
  const emit = jest.fn();
  const record = jest.fn();

  beforeEach(() => {
    started = [];
    updateWhere = undefined;
    saved = undefined;
    raw = {
      id: APPOINTMENT_ID,
      professionalId: APPOINTMENT.professional.id,
      status: 'CONFIRMED',
      date: '2026-12-07',
      startTime: '14:00:00',
    };
    emit.mockReset();
    record.mockReset().mockResolvedValue(undefined);

    const db = {
      // db.update(appointments).set({ status }).where(...).returning(...): the job gets the
      // started ones back; a manual status change gets the appointment id back
      update: () => ({
        set: (changes: Record<string, unknown>) => ({
          where: (where: unknown) => {
            updateWhere = where;
            saved = changes;
            return {
              returning: () =>
                Promise.resolve(changes.status === 'IN_PROGRESS' ? started : [{ id: raw.id }]),
            };
          },
        }),
      }),
      // findRaw: db.select().from().where().limit()
      select: () => ({
        from: () => ({
          where: () => ({ limit: () => Promise.resolve([raw]) }),
        }),
      }),
      // startDue runs in a transaction: the work gets the same mock, and a failure rejects it
      transaction: (work: (tx: unknown) => Promise<unknown>) => work(db),
    } as unknown as DrizzleDB;

    service = new AppointmentService(
      db,
      new ConfigService({ APP_TIME_ZONE: 'America/Sao_Paulo' }),
      { emit } as unknown as EventEmitter2,
      { record } as unknown as AuditService,
    );
    // The appointment with names, as the API returns it (its query is covered elsewhere)
    jest
      .spyOn(service as unknown as { findById: () => Promise<AppointmentResponseDto> }, 'findById')
      .mockResolvedValue(APPOINTMENT);
  });

  it('moves the due appointments to IN_PROGRESS, emits the event and audits it', async () => {
    started = [{ id: APPOINTMENT_ID }];

    await expect(service.startDue()).resolves.toBe(1);
    expect(saved).toEqual({ status: 'IN_PROGRESS' });

    expect(updateWhere).toBeDefined();
    expect(emit).toHaveBeenCalledWith(AppointmentEvents.STATUS_CHANGED, {
      appointment: APPOINTMENT,
      from: 'CONFIRMED',
      to: 'IN_PROGRESS',
      // Made by the system: nobody is skipped in the notifications, and staff isn't told
      actorUserId: null,
      actorRole: null,
    });
    expect(record).toHaveBeenCalledWith({
      userId: null,
      module: 'Agendamentos',
      action: 'Alterar status',
      target: {
        id: APPOINTMENT_ID,
        name: 'Mariana Costa, Coloração completa, 07/12/2026 às 14:00',
      },
      description:
        'Status de "Mariana Costa, Coloração completa, 07/12/2026 às 14:00" alterado ' +
        'automaticamente para Em andamento. Status anterior: Confirmado.',
    });
  });

  it('emits the events only after every audit entry is recorded (after the commit)', async () => {
    started = [{ id: APPOINTMENT_ID }, { id: APPOINTMENT_ID }];
    record.mockImplementation(() => {
      expect(emit).not.toHaveBeenCalled();
      return Promise.resolve();
    });

    await expect(service.startDue()).resolves.toBe(2);
    expect(record).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledTimes(2);
  });

  it('fails as a whole, with no event, when an audit entry cannot be recorded', async () => {
    started = [{ id: APPOINTMENT_ID }, { id: APPOINTMENT_ID }];
    record.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('banco fora do ar'));

    // The transaction is rolled back: the scheduler logs it and the next run tries again
    await expect(service.startDue()).rejects.toThrow('banco fora do ar');
    expect(emit).not.toHaveBeenCalled();
  });

  it('does nothing when no appointment is due', async () => {
    await expect(service.startDue()).resolves.toBe(0);
    expect(emit).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });

  describe('manual start, only on the appointment day', () => {
    const today = () => service.now().date;
    // The mocked UPDATE to IN_PROGRESS answers with `started`: here, the appointment itself
    beforeEach(() => {
      started = [{ id: APPOINTMENT_ID }];
    });

    it('lets staff start a confirmed appointment early on its day', async () => {
      raw = { ...raw, status: 'CONFIRMED', date: today(), startTime: '23:59:00' };
      await service.updateStatus(APPOINTMENT_ID, 'IN_PROGRESS', ADMIN);
      expect(saved).toEqual({ status: 'IN_PROGRESS' });
    });

    it('lets a professional start their own appointment', async () => {
      jest
        .spyOn(
          service as unknown as { ownProfessionalId: () => Promise<string> },
          'ownProfessionalId',
        )
        .mockResolvedValue(APPOINTMENT.professional.id);
      raw = { ...raw, status: 'CONFIRMED', date: today() };
      const professional: SessionUser = { ...ADMIN, role: 'PROFESSIONAL' };
      await service.updateStatus(APPOINTMENT_ID, 'IN_PROGRESS', professional);
      expect(saved).toEqual({ status: 'IN_PROGRESS' });
    });

    it.each(['2099-01-01', '2020-01-01'])('refuses an appointment on %s', async (date) => {
      raw = { ...raw, status: 'CONFIRMED', date };
      await expect(service.updateStatus(APPOINTMENT_ID, 'IN_PROGRESS', ADMIN)).rejects.toThrow(
        new BadRequestException(
          'O atendimento só pode ser iniciado manualmente no dia do agendamento',
        ),
      );
      expect(saved).toBeUndefined();
    });

    it('still requires the appointment to be confirmed', async () => {
      raw = { ...raw, status: 'SCHEDULED', date: today() };
      await expect(
        service.updateStatus(APPOINTMENT_ID, 'IN_PROGRESS', ADMIN),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(saved).toBeUndefined();
    });
  });

  describe('no-show only once the start time has come', () => {
    it('refuses a confirmed appointment that has not started yet', async () => {
      raw = { ...raw, status: 'CONFIRMED', date: '2099-01-01' };
      await expect(service.updateStatus(APPOINTMENT_ID, 'NO_SHOW', ADMIN)).rejects.toThrow(
        new BadRequestException(
          'Não compareceu só pode ser marcado a partir do horário de início do agendamento. ' +
            'Antes disso, cancele o agendamento',
        ),
      );
      expect(saved).toBeUndefined();
    });

    it('accepts a confirmed appointment whose start time has passed', async () => {
      raw = { ...raw, status: 'CONFIRMED', date: '2020-01-01' };
      await service.updateStatus(APPOINTMENT_ID, 'NO_SHOW', ADMIN);
      expect(saved).toEqual({ status: 'NO_SHOW' });
    });

    it('accepts an appointment in progress', async () => {
      raw = { ...raw, status: 'IN_PROGRESS', date: '2020-01-01' };
      await service.updateStatus(APPOINTMENT_ID, 'NO_SHOW', ADMIN);
      expect(saved).toEqual({ status: 'NO_SHOW' });
    });
  });

  describe('audit of a manual status change (RF23-NF05)', () => {
    it('adds the previous status to the audit entry', async () => {
      raw = { ...raw, status: 'IN_PROGRESS', date: '2020-01-01' };
      const { notes } = await collectAuditNotes(() =>
        service.updateStatus(APPOINTMENT_ID, 'NO_SHOW', ADMIN),
      );
      expect(notes).toEqual(['Status anterior: Em andamento.']);
    });
  });

  describe('AppointmentScheduler', () => {
    it('runs the automatic start', async () => {
      const startDue = jest.spyOn(service, 'startDue').mockResolvedValue(2);
      await new AppointmentScheduler(service).startDueAppointments();
      expect(startDue).toHaveBeenCalled();
    });

    it('logs a failure instead of throwing, so the next run tries again', async () => {
      jest.spyOn(service, 'startDue').mockRejectedValue(new Error('db down'));
      await expect(new AppointmentScheduler(service).startDueAppointments()).resolves.toBe(
        undefined,
      );
    });
  });
});
