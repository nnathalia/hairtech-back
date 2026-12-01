import {
  candidateSlots,
  describeRanges,
  findOverlap,
  fitsAnyRange,
  fitsWorkHours,
  minutesOfDay,
} from './work-hours';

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

// 08:00-12:00 and 13:00-18:00 (lunch from 12:00 to 13:00)
const LUNCH_BREAK = [
  { start: '13:00:00', end: '18:00:00' },
  { start: '08:00:00', end: '12:00:00' },
];

describe('several time ranges in a day', () => {
  it.each([
    ['08:00', 240, true], // the whole morning
    ['11:00', 60, true], // ends exactly at lunch
    ['13:00', 60, true],
    ['11:00', 120, false], // RN29: would run through lunch, even though both ranges are work time
    ['12:00', 30, false], // during lunch
  ])('%s for %i minutes fits: %s', (start, duration, fits) => {
    expect(fitsAnyRange(start, duration, LUNCH_BREAK)).toBe(fits);
  });

  it('finds the first two ranges that overlap, in any order (RN24)', () => {
    expect(findOverlap(LUNCH_BREAK)).toBeUndefined();
    // One may start exactly when the previous one ends
    expect(
      findOverlap([
        { start: '08:00', end: '12:00' },
        { start: '12:00', end: '13:00' },
      ]),
    ).toBe(undefined);
    expect(
      findOverlap([
        { start: '13:00', end: '18:00' },
        { start: '08:00', end: '12:00' },
        { start: '11:30', end: '12:30' },
      ]),
    ).toEqual([
      { start: '08:00', end: '12:00' },
      { start: '11:30', end: '12:30' },
    ]);
  });

  it('describes the ranges in order', () => {
    expect(describeRanges(LUNCH_BREAK)).toBe('08:00 às 12:00, 13:00 às 18:00');
  });
});

describe('candidate slots (RN37)', () => {
  it('go every 30 minutes from the start of each range, while the service fits in it', () => {
    expect(candidateSlots(LUNCH_BREAK, 90)).toEqual([
      '08:00',
      '08:30',
      '09:00',
      '09:30',
      '10:00',
      '10:30', // 10:30 + 1h30 = 12:00
      '13:00',
      '13:30',
      '14:00',
      '14:30',
      '15:00',
      '15:30',
      '16:00',
      '16:30', // 16:30 + 1h30 = 18:00
    ]);
  });

  it('count from the start of the range, even when it is not on the hour', () => {
    expect(candidateSlots([{ start: '09:15', end: '11:00' }], 45)).toEqual([
      '09:15',
      '09:45',
      '10:15',
    ]);
  });

  it('are empty when the service is longer than every range', () => {
    expect(candidateSlots(LUNCH_BREAK, 360)).toEqual([]);
  });

  it('keep each service inside one range, even when two ranges touch (RN29)', () => {
    // 09:30 for 1h would end at 10:30, across the two ranges
    expect(
      candidateSlots(
        [
          { start: '08:00', end: '10:00' },
          { start: '10:00', end: '11:00' },
        ],
        60,
      ),
    ).toEqual(['08:00', '08:30', '09:00', '10:00']);
  });
});
