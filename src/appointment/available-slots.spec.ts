import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { AuditService } from '../audit/audit.service';
import type { SessionUser } from '../auth/types/jwt-payload';
import type { DrizzleDB } from '../db/database.constants';
import { AppointmentService } from './appointment.service';

const PRO = '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c';
const SERVICE = '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f';
const ADMIN = { sub: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f', role: 'ADMIN' } as SessionUser;
const KENJI = { sub: 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c', role: 'PROFESSIONAL' } as SessionUser;
// A Friday
const DATE = '2026-11-20';

/** Any chain of query-builder calls that, awaited, gives `result`. */
function query(result: () => Promise<unknown>): unknown {
  const chain: unknown = new Proxy(() => chain, {
    get: (_, key) =>
      key === 'then'
        ? (onFulfilled?: (value: unknown) => unknown, onRejected?: (error: unknown) => unknown) =>
            result().then(onFulfilled, onRejected)
        : () => chain,
  });
  return chain;
}

describe('AppointmentService.availableSlots (RN37)', () => {
  // Results of the selects, in the order they run
  let selects: unknown[][];
  let service: AppointmentService;

  // The rows each step reads
  const SERVICE_ROW = [{ active: true, specialtyId: 'x', durationMinutes: 60, price: 120 }];
  const ACTIVE_PRO = [{ active: true }];
  const HAS_SPECIALTY = [{ id: 'x' }];
  const FRIDAY = [{ id: 'row-fri' }];
  // The salon's default shift, with lunch from 12:00 to 13:00 (RF18)
  const DEFAULT_SHIFT = [
    { start: '08:00:00', end: '12:00:00' },
    { start: '13:00:00', end: '18:00:00' },
  ];
  // Own ranges: lunch from 12:00 to 13:00
  const LUNCH_BREAK = [
    { start: '08:00:00', end: '12:00:00' },
    { start: '13:00:00', end: '15:00:00' },
  ];
  const checks = () => [SERVICE_ROW, ACTIVE_PRO, HAS_SPECIALTY];

  beforeEach(() => {
    selects = [];
    const db = {
      select: () => query(() => Promise.resolve(selects.shift() ?? [])),
    } as unknown as DrizzleDB;
    service = new AppointmentService(
      db,
      { getOrThrow: () => 'America/Sao_Paulo' } as unknown as ConfigService,
      {} as EventEmitter2,
      {} as AuditService,
    );
    // The day before, so no slot has passed
    jest.spyOn(service, 'now').mockReturnValue({ date: '2026-11-19', time: '10:00' });
  });

  it('lists every 30 minutes from the start of each range, marking busy times (RF19-NF04)', async () => {
    selects = [
      ...checks(),
      FRIDAY,
      LUNCH_BREAK,
      DEFAULT_SHIFT,
      // Busy from 09:00 to 10:00 and from 13:30 to 14:00
      [
        { startTime: '09:00:00', durationMinutes: 60 },
        { startTime: '13:30:00', durationMinutes: 30 },
      ],
    ];

    const result = await service.availableSlots(
      { professionalId: PRO, serviceId: SERVICE, date: DATE },
      ADMIN,
    );

    expect(result).toEqual({
      date: DATE,
      professionalId: PRO,
      serviceId: SERVICE,
      durationMinutes: 60,
      workDay: true,
      timeRanges: [
        { startTime: '08:00', endTime: '12:00' },
        { startTime: '13:00', endTime: '15:00' },
      ],
      // 08:30 would run into 09:00; 11:00 ends exactly at lunch; 13:00 and 13:30 hit 13:30
      slots: [
        { startTime: '08:00', endTime: '09:00', available: true },
        { startTime: '08:30', endTime: '09:30', available: false },
        { startTime: '09:00', endTime: '10:00', available: false },
        { startTime: '09:30', endTime: '10:30', available: false },
        { startTime: '10:00', endTime: '11:00', available: true },
        { startTime: '10:30', endTime: '11:30', available: true },
        { startTime: '11:00', endTime: '12:00', available: true },
        { startTime: '13:00', endTime: '14:00', available: false },
        { startTime: '13:30', endTime: '14:30', available: false },
        { startTime: '14:00', endTime: '15:00', available: true },
      ],
    });
  });

  it('uses the default shift when the day has no ranges of its own (RN26)', async () => {
    selects = [...checks(), FRIDAY, [], DEFAULT_SHIFT, []];
    const result = await service.availableSlots(
      { professionalId: PRO, serviceId: SERVICE, date: DATE },
      ADMIN,
    );
    expect(result.timeRanges).toEqual([
      { startTime: '08:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '18:00' },
    ]);
    // 08:00 ... 11:00 before lunch and 13:00 ... 17:00 after it
    expect(result.slots).toHaveLength(16);
    expect(result.slots.map((slot) => slot.startTime)).not.toContain('11:30');
    expect(result.slots.at(-1)).toEqual({ startTime: '17:00', endTime: '18:00', available: true });
    expect(result.slots.every((slot) => slot.available)).toBe(true);
  });

  it('marks the times that already passed today as unavailable', async () => {
    jest.spyOn(service, 'now').mockReturnValue({ date: DATE, time: '10:10' });
    selects = [...checks(), FRIDAY, LUNCH_BREAK, DEFAULT_SHIFT, []];
    const result = await service.availableSlots(
      { professionalId: PRO, serviceId: SERVICE, date: DATE },
      ADMIN,
    );
    expect(result.slots[0]).toEqual({ startTime: '08:00', endTime: '09:00', available: false });
    expect(result.slots.find((slot) => slot.available)).toEqual({
      startTime: '10:30',
      endTime: '11:30',
      available: true,
    });
  });

  it('has no slots on a day the professional does not work', async () => {
    selects = [...checks(), []];
    const result = await service.availableSlots(
      { professionalId: PRO, serviceId: SERVICE, date: DATE },
      ADMIN,
    );
    expect(result).toMatchObject({ workDay: false, timeRanges: [], slots: [] });
  });

  it('requires the professional for admins and receptionists', async () => {
    await expect(service.availableSlots({ serviceId: SERVICE, date: DATE }, ADMIN)).rejects.toThrow(
      new BadRequestException('Informe o profissional (professionalId)'),
    );
  });

  it('applies the booking rules about the service and the professional', async () => {
    selects = [[{ ...SERVICE_ROW[0], active: false }], ACTIVE_PRO];
    await expect(
      service.availableSlots({ professionalId: PRO, serviceId: SERVICE, date: DATE }, ADMIN),
    ).rejects.toThrow(new BadRequestException('O serviço informado está inativo'));
  });

  it('shows professionals only their own slots', async () => {
    const other = 'a9c4e2b7-3d5f-4a1e-9b8c-6d2f4a8e1c3b';
    selects = [[{ id: PRO }], ...checks(), []];
    const result = await service.availableSlots(
      { professionalId: other, serviceId: SERVICE, date: DATE },
      KENJI,
    );
    expect(result.professionalId).toBe(PRO);
  });

  it('answers 404 to a professional without a profile', async () => {
    selects = [[]];
    await expect(service.availableSlots({ serviceId: SERVICE, date: DATE }, KENJI)).rejects.toThrow(
      NotFoundException,
    );
  });
});
