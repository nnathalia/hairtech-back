/** "14:30:00" (Postgres time) -> "14:30". */
export const toHHMM = (time: string): string => time.slice(0, 5);

/** "14:30" + 45 min -> "15:15" (wraps past midnight). */
export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  const total = (hours * 60 + mins + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
