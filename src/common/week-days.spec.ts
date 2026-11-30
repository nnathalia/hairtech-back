import { isoDayOfWeek, weekDayName, weekDayNumber } from './week-days';

describe('week days (ISO 8601)', () => {
  it('numbers the days from 1 = Monday to 7 = Sunday', () => {
    expect(weekDayNumber('MONDAY')).toBe(1);
    expect(weekDayNumber('SATURDAY')).toBe(6);
    expect(weekDayNumber('SUNDAY')).toBe(7);
  });

  it('translates the stored number back to the name', () => {
    expect(weekDayName(1)).toBe('MONDAY');
    expect(weekDayName(7)).toBe('SUNDAY');
  });

  it.each([0, 8, 1.5])('rejects the day number %p', (day) => {
    expect(() => weekDayName(day)).toThrow(RangeError);
  });

  it('gives the ISO day of a date', () => {
    expect(isoDayOfWeek('2026-11-16')).toBe(1); // segunda-feira
    expect(isoDayOfWeek('2026-11-20')).toBe(5); // sexta-feira
    expect(isoDayOfWeek('2026-11-22')).toBe(7); // domingo
  });
});
