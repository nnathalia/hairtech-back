import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  CreateAppointmentDto,
  CUSTOMER_NOT_EDITABLE,
  UpdateAppointmentDto,
  UpdateAppointmentStatusDto,
} from './appointment-input.dto';
import { ListAppointmentsQueryDto } from './list-appointments-query.dto';

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) => {
  const dto = plainToInstance(cls, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

const VALID = {
  customerId: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74',
  serviceId: '8c4d2e6f-1a3b-4c5d-9e7f-0a1b2c3d4e5f',
  professionalId: '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c',
  date: '2026-11-20',
  startTime: '14:30',
};

describe('CreateAppointmentDto', () => {
  it('accepts a complete appointment, with notes optional', () => {
    expect(check(CreateAppointmentDto, VALID).messages).toEqual([]);
    const { dto, messages } = check(CreateAppointmentDto, { ...VALID, notes: '  Franja curta. ' });
    expect(messages).toEqual([]);
    expect(dto.notes).toBe('Franja curta.');
  });

  it('requires customer, service, professional, date and time', () => {
    expect(check(CreateAppointmentDto, {}).messages).toEqual(
      expect.arrayContaining([
        'O cliente deve ser um ID (UUID) válido',
        'O serviço deve ser um ID (UUID) válido',
        'O profissional deve ser um ID (UUID) válido',
        'Data inválida. Use o formato AAAA-MM-DD',
        'Horário inválido. Use o formato HH:MM (24 horas)',
      ]),
    );
  });

  it.each([
    ['date', '20/11/2026', 'Data inválida. Use o formato AAAA-MM-DD'],
    ['date', '2026-02-30', 'Data inválida. Use o formato AAAA-MM-DD'],
    ['startTime', '14h30', 'Horário inválido. Use o formato HH:MM (24 horas)'],
    ['startTime', '25:00', 'Horário inválido. Use o formato HH:MM (24 horas)'],
    ['notes', 'a'.repeat(1001), 'As observações devem ter no máximo 1000 caracteres'],
  ])('rejects %s = "%s"', (field, value, message) => {
    expect(check(CreateAppointmentDto, { ...VALID, [field]: value }).messages).toContain(message);
  });

  it('does not accept duration, price or status from the client', () => {
    const { dto } = check(CreateAppointmentDto, {
      ...VALID,
      durationMinutes: 5,
      price: 0,
      status: 'COMPLETED',
    });
    expect(dto).not.toHaveProperty('durationMinutes');
    expect(dto).not.toHaveProperty('price');
    expect(dto).not.toHaveProperty('status');
  });
});

describe('UpdateAppointmentDto', () => {
  it('accepts any subset of fields, and null to clear the notes', () => {
    expect(check(UpdateAppointmentDto, { startTime: '15:00' }).messages).toEqual([]);
    expect(check(UpdateAppointmentDto, { notes: null }).messages).toEqual([]);
  });

  it('does not change the status (it has its own route)', () => {
    expect(check(UpdateAppointmentDto, { status: 'CANCELED' }).dto).not.toHaveProperty('status');
  });

  it.each([VALID.customerId, 'qualquer-coisa'])(
    'refuses a customer (RF21: rebook for the right one), even the current one: %s',
    (customerId) => {
      expect(check(UpdateAppointmentDto, { customerId, startTime: '15:00' }).messages).toEqual([
        CUSTOMER_NOT_EDITABLE,
      ]);
    },
  );

  it('still accepts an edit without the customer', () => {
    const { customerId: _customer, ...withoutCustomer } = VALID;
    expect(check(UpdateAppointmentDto, withoutCustomer).messages).toEqual([]);
  });
});

describe('UpdateAppointmentStatusDto', () => {
  it('accepts the statuses of the flow', () => {
    expect(check(UpdateAppointmentStatusDto, { status: 'CONFIRMED' }).messages).toEqual([]);
  });

  it.each(['AGENDADO', 'confirmed', ''])('rejects the status "%s"', (status) => {
    expect(check(UpdateAppointmentStatusDto, { status }).messages).toContain('Status inválido');
  });
});

describe('ListAppointmentsQueryDto', () => {
  it('reuses the shared pagination and accepts the filters', () => {
    const { dto, messages } = check(ListAppointmentsQueryDto, {
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      status: 'SCHEDULED',
    });
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20 });
  });

  it('rejects an invalid date filter', () => {
    expect(check(ListAppointmentsQueryDto, { date: '2026-11-31' }).messages).toContain(
      'Data inválida. Use o formato AAAA-MM-DD',
    );
  });
});
