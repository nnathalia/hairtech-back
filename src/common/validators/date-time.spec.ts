import {
  dayOfWeek,
  isCalendarDate,
  isTimeOfDay,
  isValidTimeZone,
  localDateTime,
} from './date-time';

describe('date-time helpers', () => {
  it.each(['2026-11-20', '2028-02-29', '1999-12-31'])('accepts the date %s', (date) => {
    expect(isCalendarDate(date)).toBe(true);
  });

  it.each(['2026-02-30', '2026-13-01', '20/11/2026', '2026-1-5', ''])(
    'rejects the date "%s"',
    (date) => {
      expect(isCalendarDate(date)).toBe(false);
    },
  );

  it.each(['00:00', '09:05', '14:30', '23:59'])('accepts the time %s', (time) => {
    expect(isTimeOfDay(time)).toBe(true);
  });

  it.each(['24:00', '9:05', '14:60', '14:30:00', '2pm'])('rejects the time "%s"', (time) => {
    expect(isTimeOfDay(time)).toBe(false);
  });

  it('gives the day of the week with 0 = Sunday', () => {
    expect(dayOfWeek('2026-11-15')).toBe(0); // domingo
    expect(dayOfWeek('2026-11-20')).toBe(5); // sexta-feira
    expect(dayOfWeek('2026-11-21')).toBe(6); // sábado
  });

  it("uses the salon's time zone, not the server's", () => {
    // 01:30 UTC on Nov 20 is still 22:30 on Nov 19 in São Paulo (UTC-3)
    const instant = new Date('2026-11-20T01:30:00Z');
    expect(localDateTime('America/Sao_Paulo', instant)).toEqual({
      date: '2026-11-19',
      time: '22:30',
    });
    expect(localDateTime('UTC', instant)).toEqual({ date: '2026-11-20', time: '01:30' });
  });

  it('validates time zone names', () => {
    expect(isValidTimeZone('America/Sao_Paulo')).toBe(true);
    expect(isValidTimeZone('Brasil/Hora_Certa')).toBe(false);
  });
});
