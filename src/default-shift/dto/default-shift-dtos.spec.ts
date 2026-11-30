import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateDefaultShiftDto, UpdateDefaultShiftDto } from './default-shift-input.dto';

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) =>
  validateSync(plainToInstance(cls, body), { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );

describe('CreateDefaultShiftDto', () => {
  it('accepts a name and times in HH:MM', () => {
    expect(
      check(CreateDefaultShiftDto, { name: 'Manhã', startTime: '07:00', endTime: '12:00' }),
    ).toEqual([]);
  });

  it('requires every field', () => {
    expect(check(CreateDefaultShiftDto, {})).toEqual(
      expect.arrayContaining([
        'O nome é obrigatório',
        'Horário inválido. Use o formato HH:MM (24 horas)',
      ]),
    );
  });

  it.each(['8:00', '24:00', '08:00:00', '8h'])('rejects the time "%s"', (startTime) => {
    expect(
      check(CreateDefaultShiftDto, { name: 'Integral', startTime, endTime: '18:00' }),
    ).toContain('Horário inválido. Use o formato HH:MM (24 horas)');
  });
});

describe('UpdateDefaultShiftDto', () => {
  it('accepts any subset of fields', () => {
    expect(check(UpdateDefaultShiftDto, { endTime: '17:00' })).toEqual([]);
    expect(check(UpdateDefaultShiftDto, { name: 'Tarde' })).toEqual([]);
  });
});
