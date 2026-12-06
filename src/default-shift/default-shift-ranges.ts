import { ConflictException } from '@nestjs/common';
import { asc } from 'drizzle-orm';
import type { TimeRange } from '../appointment/work-hours';
import type { DrizzleDB } from '../db/database.constants';
import { defaultShiftRanges } from '../db/schema';

type Reader = Pick<DrizzleDB, 'select'>;

export const DEFAULT_SHIFT_NOT_SET =
  'O turno padrão do salão ainda não foi configurado. Um administrador precisa configurá-lo ' +
  'antes de definir os dias de atendimento dos profissionais';

/** The ranges of the salon's default shift, by start: empty while the admin hasn't set it. */
export function loadDefaultShiftRanges(db: Reader): Promise<TimeRange[]> {
  return db
    .select({ start: defaultShiftRanges.startTime, end: defaultShiftRanges.endTime })
    .from(defaultShiftRanges)
    .orderBy(asc(defaultShiftRanges.startTime));
}

/**
 * The id of the default shift, which a new work day follows (work_schedules.default_shift_id).
 * Answers 409 while the shift has no ranges, so no work day is left without hours.
 */
export async function requireDefaultShiftId(db: Reader): Promise<string> {
  const [range] = await db
    .select({ defaultShiftId: defaultShiftRanges.defaultShiftId })
    .from(defaultShiftRanges)
    .limit(1);
  if (!range) throw new ConflictException(DEFAULT_SHIFT_NOT_SET);
  return range.defaultShiftId;
}
