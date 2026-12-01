import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import type { AuditService } from '../audit/audit.service';
import type { SessionUser } from '../auth/types/jwt-payload';
import type { DrizzleDB } from '../db/database.constants';
import { BillingController } from './billing.controller';
import { assertValidPeriod, BillingService } from './billing.service';
import type { BillingResponseDto } from './dto/billing-response.dto';

const ADMIN = { sub: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f', role: 'ADMIN' } as SessionUser;
const MAY = { dateFrom: '2026-05-01', dateTo: '2026-05-31' };

describe('billing', () => {
  it('is only for ADMIN (RN18)', () => {
    expect(Reflect.getMetadata(ROLES_KEY, BillingController)).toEqual(['ADMIN']);
  });

  it('refuses a period that ends before it starts, or longer than 366 days', () => {
    expect(() => assertValidPeriod({ dateFrom: '2026-05-31', dateTo: '2026-05-01' })).toThrow(
      new BadRequestException('A data inicial não pode ser depois da data final'),
    );
    expect(() => assertValidPeriod({ dateFrom: '2025-01-01', dateTo: '2026-12-31' })).toThrow(
      new BadRequestException('O período pode ter no máximo 366 dias'),
    );
    expect(() => assertValidPeriod(MAY)).not.toThrow();
  });

  describe('report (RN45)', () => {
    const record = jest.fn().mockResolvedValue(undefined);
    const summary = { summary: { total: 18430, completed: 161 } } as BillingResponseDto;
    let service: BillingService;

    beforeEach(() => {
      record.mockClear();
      const db = {
        // The issuer: db.select().from(users).where().limit()
        select: () => ({
          from: () => ({
            where: () => ({
              limit: () => Promise.resolve([{ id: ADMIN.sub, name: 'Juliette Ferrars' }]),
            }),
          }),
        }),
      } as unknown as DrizzleDB;
      service = new BillingService(db, new ConfigService({ APP_TIME_ZONE: 'America/Sao_Paulo' }), {
        record,
      } as unknown as AuditService);
    });

    it('has exactly the figures of the query, plus who issued it and when', async () => {
      const query = jest.spyOn(service, 'summary').mockResolvedValue(summary);

      const report = await service.report(MAY, ADMIN);

      expect(query).toHaveBeenCalledWith(MAY);
      expect(report).toEqual({
        summary: summary.summary,
        period: undefined,
        comparison: undefined,
        weeks: undefined,
        byService: undefined,
        byProfessional: undefined,
        byCategory: undefined,
        issuedBy: { id: ADMIN.sub, name: 'Juliette Ferrars' },
        issuedAt: {
          date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          time: expect.stringMatching(/^\d{2}:\d{2}$/),
        },
      });
    });

    it('records the issue in the audit trail', async () => {
      jest.spyOn(service, 'summary').mockResolvedValue(summary);
      await service.report(MAY, ADMIN);
      expect(record).toHaveBeenCalledWith({
        userId: ADMIN.sub,
        module: 'Faturamento',
        action: 'Gerar relatório',
        description: 'Período 01 – 31 de maio de 2026 — 161 atendimentos concluídos, R$ 18.430,00',
      });
    });
  });
});
