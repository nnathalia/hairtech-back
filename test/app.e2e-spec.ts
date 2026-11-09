import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DRIZZLE } from './../src/db/database.constants';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;
  const dbMock = { execute: jest.fn() };

  beforeEach(async () => {
    dbMock.execute.mockReset();

    // Substitui a conexão real do banco para o teste não depender do Postgres
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DRIZZLE)
      .useValue(dbMock)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('/health (GET) retorna 200 quando o banco responde', async () => {
    dbMock.execute.mockResolvedValue([{ '?column?': 1 }]);

    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      database: { status: 'up' },
    });
    expect(typeof response.body.uptime).toBe('number');
    expect(typeof response.body.database.latencyMs).toBe('number');
    expect(new Date(response.body.timestamp).toISOString()).toBe(response.body.timestamp);
  });

  it('/health (GET) retorna 503 quando o banco está indisponível', async () => {
    dbMock.execute.mockRejectedValue(new Error('connection refused'));

    const response = await request(app.getHttpServer()).get('/health').expect(503);

    expect(response.body).toMatchObject({
      status: 'error',
      database: { status: 'down' },
    });
  });
});
