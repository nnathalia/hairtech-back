import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import { localDateTime } from '../common/validators/date-time';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { defaultShiftRanges, defaultShifts } from '../db/schema';
import { assertNoAppointmentsOutside } from '../professional/schedule-conflicts';
import { toValidRanges } from '../professional/time-ranges';
import { loadDefaultShiftRanges } from './default-shift-ranges';
import type { SetDefaultShiftDto } from './dto/default-shift-input.dto';
import { type DefaultShiftResponseDto, toRangeDtos } from './dto/default-shift-response.dto';

/**
 * The salon's default shift (RF18, settings): a single row (default_shifts) with one or more
 * time ranges. Every work day references it and, without ranges of its own, follows it (RN26),
 * so editing it changes all of them.
 */
@Injectable()
export class DefaultShiftService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
  ) {}

  /** The default shift; `timeRanges` is empty while it hasn't been set. */
  async get(): Promise<DefaultShiftResponseDto> {
    return { timeRanges: toRangeDtos(await loadDefaultShiftRanges(this.db)) };
  }

  /**
   * Replaces the ranges of the default shift (1 or more, without overlapping: 400). The new
   * hours apply right away to every work day that follows the shift, so their future
   * appointments must still fit in one of the new ranges (409, RN29). The table lock makes
   * concurrent edits run one after the other.
   */
  async set(dto: SetDefaultShiftDto): Promise<DefaultShiftResponseDto> {
    const ranges = toValidRanges(dto.timeRanges);

    await this.db.transaction(async (tx) => {
      await tx.execute(sql`LOCK TABLE ${defaultShiftRanges} IN SHARE ROW EXCLUSIVE MODE`);
      await assertNoAppointmentsOutside(tx, { defaultRanges: ranges, now: this.now() });
      const defaultShiftId = await this.touchShift(tx);
      await tx.delete(defaultShiftRanges);
      await tx
        .insert(defaultShiftRanges)
        .values(
          ranges.map((range) => ({ defaultShiftId, startTime: range.start, endTime: range.end })),
        );
    });
    return { timeRanges: toRangeDtos(ranges) };
  }

  /**
   * The id of the salon's single default shift, the parent of its ranges: created the first
   * time it is set, and marked as updated on every later edit. The caller holds the table lock,
   * so two first settings can't both create it.
   */
  private async touchShift(tx: Pick<DrizzleDB, 'update' | 'insert'>): Promise<string> {
    const [updated] = await tx
      .update(defaultShifts)
      .set({ updatedAt: sql`now()` })
      .returning({ id: defaultShifts.id });
    if (updated) return updated.id;
    const [created] = await tx.insert(defaultShifts).values({}).returning({ id: defaultShifts.id });
    return created.id;
  }

  /** The salon's current date and time (APP_TIME_ZONE). */
  private now(): { date: string; time: string } {
    return localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
  }
}
