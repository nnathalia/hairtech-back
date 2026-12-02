import { ConflictException } from '@nestjs/common';
import { asc } from 'drizzle-orm';
import type { TimeRange } from '../appointment/work-hours';
import type { DrizzleDB } from '../db/database.constants';
import { defaultShiftRanges } from '../db/schema';

type Reader = Pick<DrizzleDB, 'select'>;

export const DEFAULT_SHIFT_NOT_SET =
  'O turno padrão ainda não foi configurado. Configure-o em PUT /default-shift antes de ' +
  'definir os dias de atendimento dos profissionais';

/** The ranges of the salon's default shift, by start: empty while the admin hasn't set it. */
export function loadDefaultShiftRanges(db: Reader): Promise<TimeRange[]> {
  return db
    .select({ start: defaultShiftRanges.startTime, end: defaultShiftRanges.endTime })
    .from(defaultShiftRanges)
    .orderBy(asc(defaultShiftRanges.startTime));
}

/**
 * The default shift's ranges, which a new work day follows. Answers 409 while the shift isn't
 * set, so no work day is left without hours.
 */
export async function requireDefaultShiftRanges(db: Reader): Promise<TimeRange[]> {
  const ranges = await loadDefaultShiftRanges(db);
  if (!ranges.length) throw new ConflictException(DEFAULT_SHIFT_NOT_SET);
  return ranges;
}
