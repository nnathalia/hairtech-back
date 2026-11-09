import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DRIZZLE } from './../src/db/database.constants';

describe('Database errors (e2e)', () => {
  let app: INestApplication<App>;
  const SECRET = 'secret-query-value';

  beforeEach(async () => {
    const failingQuery = () => {
      throw new DrizzleQueryError(
        'select * from "users" where "email" = $1',
        [SECRET],
        Object.assign(new Error('connection terminated'), { code: '57P01' }),
      );
    };
    // Any Drizzle chain (db.select().from().where().limit()) ends up throwing
    const db: unknown = new Proxy(() => db, {
      get: (_target, prop) => (prop === 'then' ? undefined : prop === 'limit' ? failingQuery : db),
      apply: () => db,
    });

    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DRIZZLE)
      .useValue(db)
      .compile();

    app = moduleFixture.createNestApplication({ logger: ['error'] });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('answers a generic 500 and keeps query values out of the logs', async () => {
    const output: string[] = [];
    const capture = (chunk: unknown) => {
      output.push(String(chunk));
      return true;
    };
    jest.spyOn(process.stdout, 'write').mockImplementation(capture);
    jest.spyOn(process.stderr, 'write').mockImplementation(capture);

    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@teste.com', password: 'Cabelo@2026' })
      .expect(500);

    expect(response.body).toEqual({ statusCode: 500, message: 'Internal Server Error' });
    expect(JSON.stringify(response.body)).not.toContain(SECRET);
    expect(output.join('')).toContain('Database query failed [57P01]');
    expect(output.join('')).not.toContain(SECRET);
  });
});
