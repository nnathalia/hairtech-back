import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { DRIZZLE, DrizzleDB } from './database.constants';
import { transactionAware } from './transaction';

@Global()
@Module({
  providers: [
    {
      provide: DRIZZLE,
      inject: [ConfigService],
      useFactory: (config: ConfigService): DrizzleDB => {
        const pool = new Pool({
          connectionString: config.getOrThrow<string>('DATABASE_URL'),
        });
        // Queries follow the transaction open in the request, if any (see transaction.ts)
        return transactionAware(drizzle(pool, { schema }));
      },
    },
  ],
  exports: [DRIZZLE],
})
export class DatabaseModule {}
