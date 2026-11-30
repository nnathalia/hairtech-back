import { fitsWorkHours, minutesOfDay } from './work-hours';

describe('work hours of an appointment', () => {
  it('reads HH:MM and Postgres HH:MM:SS times', () => {
    expect(minutesOfDay('08:30')).toBe(510);
    expect(minutesOfDay('18:00:00')).toBe(1080);
  });

  it.each([
    ['08:00', 60], // starts when the day starts
    ['16:00', 120], // ends exactly when the day ends
    ['12:15', 45],
  ])('accepts %s for %i minutes inside 08:00-18:00', (start, duration) => {
    expect(fitsWorkHours(start, duration, '08:00:00', '18:00:00')).toBe(true);
  });

  it.each([
    ['07:30', 60], // starts before
    ['17:30', 60], // ends after
    ['18:00', 30], // starts when the day ends
    ['23:30', 60], // would cross midnight
  ])('rejects %s for %i minutes outside 08:00-18:00', (start, duration) => {
    expect(fitsWorkHours(start, duration, '08:00:00', '18:00:00')).toBe(false);
  });
});
