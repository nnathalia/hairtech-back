import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { localDateTime } from '../common/validators/date-time';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isCheckViolation, isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { defaultShifts, workSchedules } from '../db/schema';
import { sameNormalizedName } from '../db/sql-helpers';
import { assertNoAppointmentsOutside } from '../professional/schedule-conflicts';
import type { CreateDefaultShiftDto, UpdateDefaultShiftDto } from './dto/default-shift-input.dto';
import {
  type DefaultShiftResponseDto,
  toDefaultShiftResponse,
  toHHMM,
} from './dto/default-shift-response.dto';

const NAME_IN_USE = 'Já existe um turno padrão com esse nome';
const NOT_FOUND = 'Turno padrão não encontrado';
const ALREADY_REGISTERED =
  'Já existe um turno padrão cadastrado. Edite o turno existente em vez de criar outro';
const END_BEFORE_START = 'O fim do turno deve ser depois do início';

/**
 * Default shifts of the work schedules (settings). A professional's work day points to one
 * until it gets its own hours, so editing a shift changes every day that still uses it.
 */
@Injectable()
export class DefaultShiftService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
  ) {}

  /**
   * Only one default shift may exist: once it is registered, the admin edits it instead of
   * creating another (409). The table lock makes concurrent creates wait for each other, so
   * two requests can't both see an empty table and insert.
   */
  async create(dto: CreateDefaultShiftDto): Promise<DefaultShiftResponseDto> {
    assertEndAfterStart(dto.startTime, dto.endTime);

    const [created] = await this.saveOrConflict(() =>
      this.db.transaction(async (tx) => {
        await tx.execute(sql`LOCK TABLE ${defaultShifts} IN SHARE ROW EXCLUSIVE MODE`);
        const [existing] = await tx.select({ id: defaultShifts.id }).from(defaultShifts).limit(1);
        if (existing) throw new ConflictException(ALREADY_REGISTERED);

        return tx
          .insert(defaultShifts)
          .values({ name: dto.name, startTime: dto.startTime, endTime: dto.endTime })
          .returning();
      }),
    );
    return toDefaultShiftResponse(created);
  }

  /** Every shift, ordered by start time and name (a short list, so no pagination). */
  async findAll(): Promise<DefaultShiftResponseDto[]> {
    const rows = await this.db
      .select()
      .from(defaultShifts)
      .orderBy(asc(defaultShifts.startTime), asc(defaultShifts.name));
    return rows.map(toDefaultShiftResponse);
  }

  async findOne(id: string): Promise<DefaultShiftResponseDto> {
    const [shift] = await this.db
      .select()
      .from(defaultShifts)
      .where(eq(defaultShifts.id, id))
      .limit(1);
    if (!shift) throw new NotFoundException(NOT_FOUND);
    return toDefaultShiftResponse(shift);
  }

  async update(id: string, dto: UpdateDefaultShiftDto): Promise<DefaultShiftResponseDto> {
    const { name, startTime, endTime } = dto;
    if (name === undefined && startTime === undefined && endTime === undefined) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    const timesChange = startTime !== undefined || endTime !== undefined;
    if (timesChange) {
      let hours: { start: string; end: string };
      if (startTime !== undefined && endTime !== undefined) {
        hours = { start: startTime, end: endTime };
      } else {
        // Only one of the times sent: compare it with the saved one
        const current = await this.findOne(id);
        hours = { start: startTime ?? current.startTime, end: endTime ?? current.endTime };
      }
      assertEndAfterStart(hours.start, hours.end);
      // Days that use this shift get the new hours right away: future appointments must still fit
      await assertNoAppointmentsOutside(this.db, {
        days: eq(workSchedules.defaultShiftId, id),
        hours,
        now: this.now(),
      });
    }
    if (name !== undefined) await this.assertNameAvailable(name, id);

    const changes: PgUpdateSetSource<typeof defaultShifts> = {};
    if (name !== undefined) changes.name = name;
    if (startTime !== undefined) changes.startTime = startTime;
    if (endTime !== undefined) changes.endTime = endTime;

    const [updated] = await this.saveOrConflict(() =>
      this.db.update(defaultShifts).set(changes).where(eq(defaultShifts.id, id)).returning(),
    );
    if (!updated) throw new NotFoundException(NOT_FOUND);
    return toDefaultShiftResponse(updated);
  }

  /** Shifts used by a work schedule can't be deleted: the "restrict" FK rejects it (409). */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      [deleted] = await this.db
        .delete(defaultShifts)
        .where(eq(defaultShifts.id, id))
        .returning({ id: defaultShifts.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Este turno padrão está em uso por algum profissional e não pode ser excluído',
        );
      }
      throw error;
    }
    if (!deleted) throw new NotFoundException(NOT_FOUND);
  }

  /** The shift must exist (400 otherwise): used when a professional is saved. */
  async assertExists(id: string | undefined): Promise<void> {
    if (id === undefined) return;
    const [shift] = await this.db
      .select({ id: defaultShifts.id })
      .from(defaultShifts)
      .where(eq(defaultShifts.id, id))
      .limit(1);
    if (!shift) throw new BadRequestException('O turno padrão informado não existe');
  }

  /** Same comparison as the unique index: ignoring case and accents. */
  private async assertNameAvailable(name: string, exceptId?: string): Promise<void> {
    const [existing] = await this.db
      .select({ id: defaultShifts.id })
      .from(defaultShifts)
      .where(
        and(
          sameNormalizedName(defaultShifts.name, name),
          exceptId ? ne(defaultShifts.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    if (existing) throw new ConflictException(NAME_IN_USE);
  }

  /** The salon's current date and time (APP_TIME_ZONE). */
  private now(): { date: string; time: string } {
    return localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
  }

  /**
   * Runs an insert/update, translating what another request may have changed in between: it
   * took the name first (409), or edited the other time so the shift would end before it
   * starts (the CHECK constraint rejects it: 400).
   */
  private async saveOrConflict<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(NAME_IN_USE);
      if (isCheckViolation(error)) throw new BadRequestException(END_BEFORE_START);
      throw error;
    }
  }
}

/** HH:MM strings compare correctly as text. */
function assertEndAfterStart(startTime: string, endTime: string): void {
  if (toHHMM(endTime) <= toHHMM(startTime)) {
    throw new BadRequestException(END_BEFORE_START);
  }
}
