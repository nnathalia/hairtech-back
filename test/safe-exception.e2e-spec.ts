import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DrizzleQueryError } from 'drizzle-orm/errors';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { INTERNAL_ERROR } from './../src/common/filters/safe-exception.filter';
import { AppValidationPipe } from './../src/common/pipes/app-validation.pipe';
import { DRIZZLE } from './../src/db/database.constants';

describe('Errors (e2e)', () => {
  let app: INestApplication<App>;
  const SECRET = 'secret-query-value';
  let queryError: () => Error;

  beforeEach(async () => {
    queryError = () =>
      new DrizzleQueryError(
        'select * from "users" where "email" = $1',
        [SECRET],
        Object.assign(new Error('connection terminated'), { code: '57P01' }),
      );
    // Any Drizzle chain (db.select().from().where().limit()) ends up throwing
    const db: unknown = new Proxy(() => db, {
      get: (_target, prop) =>
        prop === 'then'
          ? undefined
          : prop === 'limit'
            ? () => {
                throw queryError();
              }
            : db,
      apply: () => db,
    });

    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DRIZZLE)
      .useValue(db)
      .compile();

    app = moduleFixture.createNestApplication({ logger: ['error'] });
    app.useGlobalPipes(new AppValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  /** Swallows what the app logs, and returns it. */
  function captureOutput(): string[] {
    const output: string[] = [];
    const capture = (chunk: unknown) => {
      output.push(String(chunk));
      return true;
    };
    jest.spyOn(process.stdout, 'write').mockImplementation(capture);
    jest.spyOn(process.stderr, 'write').mockImplementation(capture);
    return output;
  }

  const login = () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana.souza@exemplo.com', password: 'Cabelo@2026' });

  it('answers a generic 500 in Portuguese and keeps query values out of the logs', async () => {
    const output = captureOutput();

    const response = await login().expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      message: INTERNAL_ERROR,
      error: 'Internal Server Error',
    });
    expect(JSON.stringify(response.body)).not.toContain(SECRET);
    expect(output.join('')).toContain('Database query failed [57P01]');
    expect(output.join('')).not.toContain(SECRET);
  });

  it('answers an unexpected error with the same generic 500, and logs it', async () => {
    queryError = () => new Error('something broke');
    const output = captureOutput();

    const response = await login().expect(500);

    expect(response.body.message).toBe(INTERNAL_ERROR);
    expect(JSON.stringify(response.body)).not.toContain('something broke');
    expect(output.join('')).toContain('something broke');
  });

  it('does not show the route of an unknown endpoint', async () => {
    const response = await request(app.getHttpServer()).get('/nao-existe').expect(404);

    expect(response.body).toEqual({
      statusCode: 404,
      message: 'Recurso não encontrado',
      error: 'Not Found',
    });
  });

  it("does not show the JSON parser's message for an invalid body", async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);

    expect(response.body.message).toBe('Os dados enviados são inválidos');
  });

  it('keeps the messages written by the app', async () => {
    const response = await request(app.getHttpServer()).get('/users').expect(401);

    expect(response.body.message).toBe('Faça login para continuar');
  });
});
