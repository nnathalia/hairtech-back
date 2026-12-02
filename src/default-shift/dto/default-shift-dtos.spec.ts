import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { SetDefaultShiftDto } from './default-shift-input.dto';

// Messages of nested objects come in "children"
const messagesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap((e) => [...Object.values(e.constraints ?? {}), ...messagesOf(e.children ?? [])]);

const check = (body: Record<string, unknown>) =>
  messagesOf(validateSync(plainToInstance(SetDefaultShiftDto, body), { whitelist: true }));

describe('SetDefaultShiftDto', () => {
  it('accepts one or more ranges in HH:MM (e.g. around lunch)', () => {
    expect(check({ timeRanges: [{ startTime: '08:00', endTime: '18:00' }] })).toEqual([]);
    expect(
      check({
        timeRanges: [
          { startTime: '08:00', endTime: '12:00' },
          { startTime: '13:00', endTime: '18:00' },
        ],
      }),
    ).toEqual([]);
  });

  it('requires at least one range', () => {
    expect(check({})).toContain('Informe as faixas de horário (timeRanges)');
    expect(check({ timeRanges: [] })).toContain('Informe ao menos uma faixa de horário');
  });

  it('rejects more than 10 ranges', () => {
    const timeRanges = Array.from({ length: 11 }, (_, i) => ({
      startTime: `${String(i + 8).padStart(2, '0')}:00`,
      endTime: `${String(i + 8).padStart(2, '0')}:30`,
    }));
    expect(check({ timeRanges })).toContain('Informe no máximo 10 faixas de horário');
  });

  it.each(['8:00', '24:00', '08:00:00', '8h'])('rejects the time "%s"', (startTime) => {
    expect(check({ timeRanges: [{ startTime, endTime: '18:00' }] })).toContain(
      'Horário inválido. Use o formato HH:MM (24 horas)',
    );
  });
});
