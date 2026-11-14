import { appointmentStatusEnum } from '../db/schema';
import type { AppointmentStatus } from '../db/schema';
import {
  ACTIVE_STATUSES,
  canChangeStatus,
  EDITABLE_STATUSES,
  PROFESSIONAL_STATUSES,
  STATUS_LABELS,
} from './appointment-status';

describe('appointment status rules', () => {
  it.each<[AppointmentStatus, AppointmentStatus]>([
    ['SCHEDULED', 'CONFIRMED'],
    ['SCHEDULED', 'IN_PROGRESS'],
    ['SCHEDULED', 'CANCELED'],
    ['SCHEDULED', 'NO_SHOW'],
    ['CONFIRMED', 'IN_PROGRESS'],
    ['CONFIRMED', 'CANCELED'],
    ['CONFIRMED', 'NO_SHOW'],
    ['IN_PROGRESS', 'COMPLETED'],
  ])('allows %s -> %s', (from, to) => {
    expect(canChangeStatus(from, to)).toBe(true);
  });

  it.each<[AppointmentStatus, AppointmentStatus]>([
    ['CONFIRMED', 'SCHEDULED'],
    ['IN_PROGRESS', 'CANCELED'],
    ['IN_PROGRESS', 'NO_SHOW'],
    ['SCHEDULED', 'COMPLETED'],
    ['SCHEDULED', 'SCHEDULED'],
  ])('rejects %s -> %s', (from, to) => {
    expect(canChangeStatus(from, to)).toBe(false);
  });

  it.each<AppointmentStatus>(['COMPLETED', 'CANCELED', 'NO_SHOW'])('treats %s as final', (from) => {
    for (const to of appointmentStatusEnum.enumValues) {
      expect(canChangeStatus(from, to)).toBe(false);
    }
  });

  it('lets professionals set only the statuses of the service itself', () => {
    expect(PROFESSIONAL_STATUSES).toEqual(['IN_PROGRESS', 'COMPLETED', 'NO_SHOW']);
  });

  it('lets only scheduled and confirmed appointments be edited', () => {
    expect(EDITABLE_STATUSES).toEqual(['SCHEDULED', 'CONFIRMED']);
  });

  it('frees the professional time only when canceled or no-show', () => {
    expect(appointmentStatusEnum.enumValues.filter((s) => !ACTIVE_STATUSES.includes(s))).toEqual([
      'CANCELED',
      'NO_SHOW',
    ]);
  });

  it('has a Portuguese label for every status', () => {
    for (const status of appointmentStatusEnum.enumValues) {
      expect(STATUS_LABELS[status]).toEqual(expect.any(String));
    }
  });
});
