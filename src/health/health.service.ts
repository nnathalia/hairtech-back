import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { HealthResponseDto } from './dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async check(): Promise<HealthResponseDto> {
    const start = Date.now();
    let dbStatus: 'up' | 'down' = 'up';

    try {
      await this.db.execute(sql`SELECT 1`);
    } catch {
      dbStatus = 'down';
    }

    return {
      status: dbStatus === 'up' ? 'ok' : 'error',
      uptime: Number(process.uptime().toFixed(2)),
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
        latencyMs: Date.now() - start,
      },
    };
  }
}
