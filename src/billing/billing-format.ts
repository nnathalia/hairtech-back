import type { Period } from './billing-period';

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const SHORT_MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moneyWhole = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});
const decimal1 = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Intl puts a no-break space after "R$"; a plain space prints and searches the same everywhere. */
const plainSpaces = (text: string) => text.replace(/ /g, ' ');

/** 18430 -> "R$ 18.430,00" */
export const formatMoney = (value: number) => plainSpaces(money.format(value));

/** 3120 -> "R$ 3.120" (bar labels) */
export const formatMoneyWhole = (value: number) => plainSpaces(moneyWhole.format(value));

/** 33.4 -> "33,4%" */
export const formatPercent = (value: number) => `${decimal1.format(value)}%`;

/** 12.4 -> "+12,4%"; -0.9 -> "-0,9%"; null -> null (plain hyphen: the PDF fonts have no "−") */
export const formatPercentChange = (value: number | null) =>
  value === null
    ? null
    : `${value > 0 ? '+' : value < 0 ? '-' : ''}${formatPercent(Math.abs(value))}`;

/** 19 -> "+19"; -3 -> "-3"; 0 -> "0" */
export const formatCountChange = (value: number) => (value > 0 ? `+${value}` : `${value}`);

/** "2026-06-01" -> "01/06/2026" */
export const formatDate = (date: string) => date.split('-').reverse().join('/');

/** "2026-04-01" -> "abr" (short month, for "vs. abr") */
export const shortMonth = (date: string) => SHORT_MONTHS[Number(date.slice(5, 7)) - 1];

/** "2026-05" of "2026-05-01" -> "maio 2026" */
export const monthYear = (date: string) =>
  `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/**
 * "01 – 31 de maio de 2026" within one month, "20 de abril – 05 de maio de 2026" within one
 * year, otherwise "20/12/2025 – 05/01/2026".
 */
export function formatPeriod({ dateFrom, dateTo }: Period): string {
  const [y1, m1, d1] = dateFrom.split('-');
  const [y2, m2, d2] = dateTo.split('-');
  if (y1 !== y2) return `${formatDate(dateFrom)} – ${formatDate(dateTo)}`;
  const month = (m: string) => MONTHS[Number(m) - 1];
  if (m1 !== m2) return `${d1} de ${month(m1)} – ${d2} de ${month(m2)} de ${y2}`;
  if (d1 === d2) return `${d1} de ${month(m1)} de ${y1}`;
  return `${d1} – ${d2} de ${month(m1)} de ${y1}`;
}
