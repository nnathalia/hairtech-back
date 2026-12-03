import 'reflect-metadata';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { defer, lastValueFrom, of, throwError } from 'rxjs';
import type { DrizzleDB } from '../db/database.constants';
import { afterCommit } from '../db/transaction';
import {
  changedFields,
  defaultTarget,
  describe as describeAudit,
  joinFields,
  normalizeTarget,
} from './audit-description';
import { addAuditNote } from './audit-notes';
import { AUDIT_KEY, type AuditOptions } from './audit.decorator';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';
import { ListAuditLogsQueryDto } from './dto/audit-log.dto';

const MARIANA = { id: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74', name: 'Mariana Costa' };
const KENJI_ID = '5f0c2a8e-3b1d-4c6f-9e7a-2d4b6c8e0f13';
const ROUTE_ID = '9d3e5f7a-1b2c-4d6e-8f0a-3c5e7a9b1d24';
const update: AuditOptions = { module: 'Clientes', action: 'Editar', kind: 'update' };

describe('audit descriptions', () => {
  it('takes the target from the saved record, and names it without the id', () => {
    expect(defaultTarget({ params: {}, response: MARIANA })).toEqual(MARIANA);
    expect(describeAudit(update, { params: {}, response: MARIANA }, {})).toEqual({
      target: MARIANA,
      description: 'Editou "Mariana Costa".',
    });
  });

  it('writes one sentence per kind of action, naming the record in quotes', () => {
    const ctx = { params: {}, response: MARIANA };
    const as = (kind: AuditOptions['kind']) => ({ ...update, kind });
    expect(describeAudit(as('create'), ctx, {}).description).toBe('Cadastrou "Mariana Costa".');
    expect(describeAudit(as('delete'), ctx, {}).description).toBe('Excluiu "Mariana Costa".');
    expect(describeAudit(as('delete'), { params: {}, response: undefined }, {}).description).toBe(
      'Excluiu um registro.',
    );
    expect(
      describeAudit({ ...update, summary: 'Reenviou o link de primeiro acesso.' }, ctx, {})
        .description,
    ).toBe('Reenviou o link de primeiro acesso.');
  });

  it('joins the field names like a sentence', () => {
    expect(joinFields(['Telefone'])).toBe('telefone');
    expect(joinFields(['Telefone', 'Observações'])).toBe('telefone e observações');
    expect(joinFields(['Nome', 'E-mail', 'Data de nascimento'])).toBe(
      'nome, e-mail e data de nascimento',
    );
  });

  it('keeps only a UUID as the target id, so the INSERT never fails on it', () => {
    expect(normalizeTarget({ id: 'abc', name: ' Turno padrão ' })).toEqual({
      id: null,
      name: 'Turno padrão',
    });
    expect(normalizeTarget({ id: MARIANA.id.toUpperCase(), name: '' })).toEqual({
      id: MARIANA.id,
      name: null,
    });
    expect(normalizeTarget(undefined)).toEqual({ id: null, name: null });
    expect(normalizeTarget({ id: null, name: 'a'.repeat(400) }).name).toHaveLength(300);
  });

  it('uses the user inside a create-user response, never the first access token', () => {
    const response = {
      user: { id: KENJI_ID, name: 'Kenji Kishimoto' },
      firstAccessToken: 'segredo-do-token',
    };
    const text = describeAudit(
      { module: 'Usuários', action: 'Criar', kind: 'create' },
      { params: {}, response },
      { name: 'Kenji Kishimoto', password: 'nunca' },
    );
    expect(text).toEqual({
      target: { id: KENJI_ID, name: 'Kenji Kishimoto' },
      description: 'Cadastrou "Kenji Kishimoto".',
    });
    expect(JSON.stringify(text)).not.toContain('segredo-do-token');
  });

  it('falls back to the route id when there is no response (204 delete)', () => {
    expect(defaultTarget({ params: { id: 'abc' }, response: undefined })).toEqual({
      id: 'abc',
      name: null,
    });
  });

  it('lists the names of the changed fields, never their values', () => {
    const { description: text } = describeAudit(
      update,
      { params: {}, response: MARIANA },
      { phone: '11999998888', notes: 'texto', password: 'Senha@123' },
    );
    expect(text).toBe('Alterou telefone, observações e senha de "Mariana Costa".');
    expect(text).not.toContain('11999998888');
    expect(text).not.toContain('Senha@123');
  });

  it('ignores unknown fields, so text typed by the client stays out', () => {
    expect(changedFields({ name: 'x', '<script>alert(1)</script>': 1, hacker: true })).toEqual([
      'Nome',
    ]);
    expect(changedFields(null)).toEqual([]);
    expect(changedFields(['name'])).toEqual([]);
  });

  it('shows the new status with its label', () => {
    const { description: text } = describeAudit(
      {
        module: 'Agendamentos',
        action: 'Alterar status',
        kind: 'status',
        statusLabel: (s) => (s === 'CANCELED' ? 'Cancelado' : s),
      },
      { params: {}, response: { id: 'a1', name: 'Agendamento', status: 'CANCELED' } },
      { status: 'CANCELED' },
    );
    expect(text).toBe('Alterou o status de "Agendamento" para Cancelado.');
  });

  it('appends the notes the route added, e.g. the previous and the new role', () => {
    const { description: text } = describeAudit(
      { module: 'Usuários', action: 'Editar', kind: 'update' },
      { params: {}, response: { id: 'u2', name: 'Ana Souza' } },
      { role: 'PROFESSIONAL' },
      ['Perfil mudou de Recepcionista para Profissional.'],
    );
    expect(text).toBe(
      'Alterou perfil de "Ana Souza". Perfil mudou de Recepcionista para Profissional.',
    );
  });

  it('cuts very long descriptions', () => {
    const { description: text } = describeAudit(update, { params: {}, response: MARIANA }, {}, [
      'a'.repeat(2000),
    ]);
    expect(text).toHaveLength(1000);
  });
});

describe('AuditService.record', () => {
  const dialect = new PgDialect();
  let inserted: Record<string, unknown> | undefined;
  let failInsert: boolean;
  const db = {
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        if (failInsert) return Promise.reject(new Error('banco fora do ar'));
        inserted = row;
        return Promise.resolve();
      },
    }),
  } as unknown as DrizzleDB;
  const service = new AuditService(db, new ConfigService({ APP_TIME_ZONE: 'America/Sao_Paulo' }));
  const rendered = (value: unknown) => dialect.sqlToQuery(value as SQL);

  beforeEach(() => {
    inserted = undefined;
    failInsert = false;
  });

  it("keeps the user's name, e-mail and role at the time of the action, in the same INSERT", async () => {
    await service.record({
      userId: 'u1',
      module: 'Clientes',
      action: 'Criar',
      target: MARIANA,
      description: 'x',
    });
    expect(inserted).toMatchObject({
      userId: 'u1',
      module: 'Clientes',
      action: 'Criar',
      targetId: MARIANA.id,
      targetName: 'Mariana Costa',
    });
    // Read from users inside the INSERT itself: no separate query before it
    const name = rendered(inserted?.userName);
    expect(name.sql).toBe('(select "users"."name" from "users" where "users"."id" = $1)');
    expect(name.params).toEqual(['u1']);
    const email = rendered(inserted?.userEmail);
    expect(email.sql).toBe(
      'coalesce((select "users"."email" from "users" where "users"."id" = $1), $2)',
    );
    expect(email.params).toEqual(['u1', null]);
    const role = rendered(inserted?.userRole);
    expect(role.sql).toBe('(select "users"."role" from "users" where "users"."id" = $1)');
    expect(role.params).toEqual(['u1']);
  });

  it('records actions without a user (e.g. login with an unknown e-mail)', async () => {
    await service.record({
      userId: null,
      userEmail: 'x@exemplo.com',
      module: 'Autenticação',
      action: 'Login falhou',
      description: 'E-mail não cadastrado',
    });
    expect(inserted).toMatchObject({
      userId: null,
      userName: null,
      userEmail: 'x@exemplo.com',
      userRole: null,
      targetId: null,
      targetName: null,
    });
  });

  it('logs a failure without the description and throws it, so the operation is undone', async () => {
    failInsert = true;
    const logError = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    await expect(
      service.record({ userId: null, module: 'Clientes', action: 'Criar', description: 'Mariana' }),
    ).rejects.toThrow('banco fora do ar');
    expect(logError).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(logError.mock.calls)).not.toContain('Mariana');
  });
});

describe('AuditService.findAll', () => {
  const dialect = new PgDialect();
  let where: SQL | undefined;
  const row = {
    id: '0a8c6e4b-2d1f-4e3a-9b5c-7d9f1a3c5e7b',
    userId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    userName: 'Ana Souza',
    userEmail: 'ana.souza@exemplo.com',
    userRole: 'RECEPTIONIST',
    module: 'Clientes',
    action: 'Editar',
    targetId: MARIANA.id as string | null,
    targetName: 'Mariana Costa' as string | null,
    description: 'x',
    createdAt: new Date('2026-11-14T15:42:10.123Z'),
  };
  let rows = [row];
  const chain = {
    from: () => chain,
    where: (value: SQL | undefined) => {
      where = value;
      return chain;
    },
    orderBy: () => chain,
    limit: () => chain,
    offset: () => Promise.resolve(rows),
  };
  const db = { $count: () => Promise.resolve(1), select: () => chain } as unknown as DrizzleDB;
  const service = new AuditService(db, new ConfigService({ APP_TIME_ZONE: 'America/Sao_Paulo' }));

  it("filters by the role at the time of the action and returns it with the user's data", async () => {
    const result = await service.findAll({ role: 'RECEPTIONIST', page: 1, limit: 20 });
    const query = dialect.sqlToQuery(where as SQL);
    expect(query.sql).toContain('"audit_logs"."user_role" = $1');
    expect(query.params).toEqual(['RECEPTIONIST']);
    expect(result.data[0].user).toEqual({
      id: row.userId,
      name: 'Ana Souza',
      email: 'ana.souza@exemplo.com',
      role: 'RECEPTIONIST',
    });
  });

  it('returns the target and filters by it', async () => {
    const result = await service.findAll({ targetId: MARIANA.id, page: 1, limit: 20 });
    const query = dialect.sqlToQuery(where as SQL);
    expect(query.sql).toContain('"audit_logs"."target_id" = $1');
    expect(query.params).toEqual([MARIANA.id]);
    expect(result.data[0].target).toEqual(MARIANA);
  });

  it('returns a null target for actions without a record (e.g. login)', async () => {
    rows = [{ ...row, targetId: null, targetName: null }];
    const result = await service.findAll({ page: 1, limit: 20 });
    rows = [row];
    expect(result.data[0].target).toBeNull();
  });

  const roleErrors = (role: string) =>
    validateSync(plainToInstance(ListAuditLogsQueryDto, { role })).flatMap((error) =>
      Object.values(error.constraints ?? {}),
    );

  it.each(['ADMIN', 'RECEPTIONIST', 'PROFESSIONAL'])('accepts the role filter %s', (role) => {
    expect(roleErrors(role)).toEqual([]);
  });

  it('rejects an unknown role', () => {
    expect(roleErrors('admin')).toEqual(['Perfil inválido']);
  });
});

describe('AuditInterceptor', () => {
  const record = jest.fn();
  const committed = jest.fn();
  let transactions: number;
  // A transaction that fails when its work fails, as Postgres rolls it back
  const db = {
    transaction: (work: (tx: unknown) => Promise<unknown>) => {
      transactions++;
      return work(db);
    },
  } as unknown as DrizzleDB;
  const contextFor = (options?: AuditOptions) => {
    const handler = () => undefined;
    if (options) Reflect.defineMetadata(AUDIT_KEY, options, handler);
    return {
      getHandler: () => handler,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: 'u1' }, params: { id: ROUTE_ID }, body: { phone: '1' } }),
      }),
    } as unknown as ExecutionContext;
  };
  // A route that schedules a side effect for after the commit, as AppointmentService does
  const route = (response: unknown): CallHandler => ({
    handle: () =>
      defer(() => {
        afterCommit(committed);
        return of(response);
      }),
  });
  const interceptor = new AuditInterceptor(
    new Reflector(),
    { record } as unknown as AuditService,
    db,
  );

  beforeEach(() => {
    record.mockReset().mockResolvedValue(undefined);
    committed.mockReset();
    transactions = 0;
  });

  it('records a marked route in the same transaction, before the commit', async () => {
    record.mockImplementation(() => {
      // Still inside the transaction: the after-commit work hasn't run yet
      expect(committed).not.toHaveBeenCalled();
      return Promise.resolve();
    });
    await expect(
      lastValueFrom(interceptor.intercept(contextFor(update), route(MARIANA))),
    ).resolves.toBe(MARIANA);
    expect(transactions).toBe(1);
    expect(record).toHaveBeenCalledWith({
      userId: 'u1',
      module: 'Clientes',
      action: 'Editar',
      target: MARIANA,
      description: 'Alterou telefone de "Mariana Costa".',
    });
    expect(committed).toHaveBeenCalledTimes(1);
  });

  it('fails the request when the audit entry cannot be recorded (rollback)', async () => {
    record.mockRejectedValue(new Error('banco fora do ar'));
    await expect(
      lastValueFrom(interceptor.intercept(contextFor(update), route(MARIANA))),
    ).rejects.toThrow('banco fora do ar');
    // Rolled back: nothing that waits for the commit runs
    expect(committed).not.toHaveBeenCalled();
  });

  it('does not record a failed request', async () => {
    const next: CallHandler = { handle: () => throwError(() => new Error('409')) };
    await expect(lastValueFrom(interceptor.intercept(contextFor(update), next))).rejects.toThrow(
      '409',
    );
    expect(record).not.toHaveBeenCalled();
  });

  it('adds the notes the route wrote with addAuditNote to the description', async () => {
    const next: CallHandler = {
      handle: () =>
        defer(() => {
          addAuditNote('Perfil mudou de Recepcionista para Profissional.');
          return of(MARIANA);
        }),
    };
    await lastValueFrom(interceptor.intercept(contextFor(update), next));
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        description:
          'Alterou telefone de "Mariana Costa". Perfil mudou de Recepcionista para Profissional.',
      }),
    );
  });

  it('ignores notes outside an audited route', () => {
    expect(() => addAuditNote('sem auditoria')).not.toThrow();
  });

  it('records a 204 route (no response body) by the route id', async () => {
    const remove: AuditOptions = { module: 'Clientes', action: 'Excluir', kind: 'delete' };
    await lastValueFrom(interceptor.intercept(contextFor(remove), route(undefined)));
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        target: { id: ROUTE_ID, name: null },
        description: 'Excluiu um registro.',
      }),
    );
  });

  it('falls back to the record id when the description fails, keeping the change', async () => {
    const broken: AuditOptions = {
      ...update,
      target: () => {
        throw new Error('bug');
      },
    };
    const logError = jest.spyOn(interceptor['logger'], 'error').mockImplementation(() => undefined);
    await expect(
      lastValueFrom(interceptor.intercept(contextFor(broken), route(MARIANA))),
    ).resolves.toBe(MARIANA);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ target: { id: ROUTE_ID, name: null }, description: 'Editar.' }),
    );
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('ignores routes without @Audit (e.g. reads), with no transaction', async () => {
    await lastValueFrom(interceptor.intercept(contextFor(), route([MARIANA])));
    expect(record).not.toHaveBeenCalled();
    expect(transactions).toBe(0);
  });
});
