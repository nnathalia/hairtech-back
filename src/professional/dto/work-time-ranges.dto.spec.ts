import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { AvailableSlotsQueryDto } from '../../appointment/dto/available-slots.dto';
import { SetWorkTimeRangesDto, WorkDayParamDto } from './work-time-ranges.dto';

/** Every message, including those of nested items. */
const messagesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...messagesOf(error.children ?? []),
  ]);
const check = (cls: new () => object, body: unknown) =>
  messagesOf(validateSync(plainToInstance(cls, body), { whitelist: true }));

describe('SetWorkTimeRangesDto', () => {
  it('accepts several ranges and an empty list', () => {
    expect(
      check(SetWorkTimeRangesDto, {
        timeRanges: [
          { startTime: '08:00', endTime: '12:00' },
          { startTime: '13:00', endTime: '18:00' },
        ],
      }),
    ).toEqual([]);
    expect(check(SetWorkTimeRangesDto, { timeRanges: [] })).toEqual([]);
  });

  it('requires the list', () => {
    expect(check(SetWorkTimeRangesDto, {})).toContain('Informe as faixas de horário (timeRanges)');
  });

  it('checks the time format of each range', () => {
    expect(
      check(SetWorkTimeRangesDto, { timeRanges: [{ startTime: '8h', endTime: '24:00' }] }),
    ).toEqual([
      'Horário inválido. Use o formato HH:MM (24 horas)',
      'Horário inválido. Use o formato HH:MM (24 horas)',
    ]);
  });

  it('refuses items that are not ranges', () => {
    expect(check(SetWorkTimeRangesDto, { timeRanges: ['08:00-12:00'] })).toContain(
      'Cada faixa de horário deve ter startTime e endTime',
    );
  });

  it('accepts at most 10 ranges', () => {
    const range = { startTime: '08:00', endTime: '08:30' };
    expect(check(SetWorkTimeRangesDto, { timeRanges: Array(11).fill(range) })).toContain(
      'Informe no máximo 10 faixas de horário por dia',
    );
  });
});

describe('WorkDayParamDto', () => {
  it('accepts the day codes only', () => {
    expect(check(WorkDayParamDto, { dayOfWeek: 'MONDAY' })).toEqual([]);
    expect(check(WorkDayParamDto, { dayOfWeek: 'segunda' })).toHaveLength(1);
  });
});

describe('AvailableSlotsQueryDto', () => {
  const VALID = {
    professionalId: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c',
    serviceId: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f',
    date: '2026-11-20',
  };

  it('accepts a professional, a service and a date', () => {
    expect(check(AvailableSlotsQueryDto, VALID)).toEqual([]);
  });

  it('requires the service and a valid date', () => {
    expect(check(AvailableSlotsQueryDto, { date: '20/11/2026' })).toEqual([
      'O serviço deve ser um ID (UUID) válido',
      'Data inválida. Use o formato AAAA-MM-DD',
    ]);
  });
});
