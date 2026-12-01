import {
  formatCountChange,
  formatMoney,
  formatMoneyWhole,
  formatPercent,
  formatPercentChange,
  formatPeriod,
  monthYear,
  shortMonth,
} from './billing-format';

describe('billing format (pt-BR)', () => {
  it('formats money in reais, with a plain space', () => {
    expect(formatMoney(18430)).toBe('R$ 18.430,00');
    expect(formatMoney(114.47)).toBe('R$ 114,47');
    expect(formatMoneyWhole(3120)).toBe('R$ 3.120');
  });

  it('formats percentages and changes', () => {
    expect(formatPercent(33.4)).toBe('33,4%');
    expect(formatPercent(100)).toBe('100,0%');
    expect(formatPercentChange(12.4)).toBe('+12,4%');
    expect(formatPercentChange(-0.9)).toBe('-0,9%');
    expect(formatPercentChange(null)).toBeNull();
    expect(formatCountChange(19)).toBe('+19');
    expect(formatCountChange(-3)).toBe('-3');
  });

  it('formats the period like the report model', () => {
    expect(formatPeriod({ dateFrom: '2026-05-01', dateTo: '2026-05-31' })).toBe(
      '01 – 31 de maio de 2026',
    );
    expect(formatPeriod({ dateFrom: '2026-04-20', dateTo: '2026-05-05' })).toBe(
      '20 de abril – 05 de maio de 2026',
    );
    expect(formatPeriod({ dateFrom: '2025-12-20', dateTo: '2026-01-05' })).toBe(
      '20/12/2025 – 05/01/2026',
    );
    expect(formatPeriod({ dateFrom: '2026-05-20', dateTo: '2026-05-20' })).toBe(
      '20 de maio de 2026',
    );
  });

  it('names months', () => {
    expect(shortMonth('2026-04-01')).toBe('abr');
    expect(monthYear('2026-05-01')).toBe('maio 2026');
  });
});
