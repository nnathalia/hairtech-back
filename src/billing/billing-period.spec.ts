import {
  daysInPeriod,
  isWholeMonth,
  percentChange,
  periodWeeks,
  previousPeriod,
  roundMoney,
  share,
} from './billing-period';

describe('billing period', () => {
  it('counts the days of a period, both ends included', () => {
    expect(daysInPeriod('2026-05-01', '2026-05-31')).toBe(31);
    expect(daysInPeriod('2026-05-10', '2026-05-10')).toBe(1);
  });

  it('knows a whole calendar month', () => {
    expect(isWholeMonth({ dateFrom: '2026-05-01', dateTo: '2026-05-31' })).toBe(true);
    expect(isWholeMonth({ dateFrom: '2028-02-01', dateTo: '2028-02-29' })).toBe(true);
    expect(isWholeMonth({ dateFrom: '2026-05-01', dateTo: '2026-05-30' })).toBe(false);
    expect(isWholeMonth({ dateFrom: '2026-05-02', dateTo: '2026-05-31' })).toBe(false);
  });

  describe('previous period (comparison)', () => {
    it('is the previous calendar month for a whole month', () => {
      expect(previousPeriod({ dateFrom: '2026-05-01', dateTo: '2026-05-31' })).toEqual({
        dateFrom: '2026-04-01',
        dateTo: '2026-04-30',
      });
      expect(previousPeriod({ dateFrom: '2026-03-01', dateTo: '2026-03-31' })).toEqual({
        dateFrom: '2026-02-01',
        dateTo: '2026-02-28',
      });
      expect(previousPeriod({ dateFrom: '2026-01-01', dateTo: '2026-01-31' })).toEqual({
        dateFrom: '2025-12-01',
        dateTo: '2025-12-31',
      });
    });

    it('is the same number of days right before, otherwise', () => {
      expect(previousPeriod({ dateFrom: '2026-05-11', dateTo: '2026-05-17' })).toEqual({
        dateFrom: '2026-05-04',
        dateTo: '2026-05-10',
      });
      expect(previousPeriod({ dateFrom: '2026-05-20', dateTo: '2026-05-20' })).toEqual({
        dateFrom: '2026-05-19',
        dateTo: '2026-05-19',
      });
    });
  });

  it('splits the period into weeks of 7 days from its first day', () => {
    expect(periodWeeks({ dateFrom: '2026-05-01', dateTo: '2026-05-31' })).toEqual([
      { label: 'Sem 1', dateFrom: '2026-05-01', dateTo: '2026-05-07' },
      { label: 'Sem 2', dateFrom: '2026-05-08', dateTo: '2026-05-14' },
      { label: 'Sem 3', dateFrom: '2026-05-15', dateTo: '2026-05-21' },
      { label: 'Sem 4', dateFrom: '2026-05-22', dateTo: '2026-05-28' },
      { label: 'Sem 5', dateFrom: '2026-05-29', dateTo: '2026-05-31' },
    ]);
    expect(periodWeeks({ dateFrom: '2026-05-20', dateTo: '2026-05-20' })).toHaveLength(1);
  });

  it('computes changes, shares and money without float noise', () => {
    expect(percentChange(18430, 16397)).toBe(12.4);
    expect(percentChange(100, 0)).toBeNull();
    expect(share(9, 170)).toBe(5.3);
    expect(share(5, 0)).toBe(0);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });
});
