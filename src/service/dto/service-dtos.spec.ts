import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateServiceDto } from './create-service.dto';
import { ListServicesQueryDto } from './list-services-query.dto';
import { UpdateServiceDto } from './update-service.dto';

const CATEGORY_ID = '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63';
const SPECIALTY_ID = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';

const VALID = {
  name: 'Coloração completa',
  categoryId: CATEGORY_ID,
  specialtyId: SPECIALTY_ID,
  durationMinutes: 120,
  price: 250,
};

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) => {
  const dto = plainToInstance(cls, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('CreateServiceDto', () => {
  it('accepts a complete service, with or without "active"', () => {
    expect(check(CreateServiceDto, VALID).messages).toEqual([]);
    expect(check(CreateServiceDto, { ...VALID, active: false }).messages).toEqual([]);
  });

  it.each(['Corte + Barba', 'Escova (cabelo longo)', 'Manicure & Pedicure'])(
    'accepts the name "%s"',
    (name) => {
      expect(check(CreateServiceDto, { ...VALID, name }).messages).toEqual([]);
    },
  );

  it('requires the category, the specialty, the duration and the price', () => {
    const { messages } = check(CreateServiceDto, { name: 'Corte' });
    expect(messages).toEqual(
      expect.arrayContaining([
        'A categoria deve ser um ID (UUID) válido',
        'A especialidade deve ser um ID (UUID) válido',
        'A duração deve ser um número inteiro de minutos',
        'O preço deve ser um número com até 2 casas decimais',
      ]),
    );
  });

  it('limits the name to 120 characters', () => {
    expect(check(CreateServiceDto, { ...VALID, name: 'a'.repeat(121) }).messages).toContain(
      'O nome deve ter no máximo 120 caracteres',
    );
  });

  it.each([
    [0, 'A duração deve ser de pelo menos 1 minuto'],
    [1441, 'A duração deve ser de no máximo 1440 minutos'],
    [30.5, 'A duração deve ser um número inteiro de minutos'],
    ['60', 'A duração deve ser um número inteiro de minutos'],
  ])('rejects the duration %p', (durationMinutes, message) => {
    expect(check(CreateServiceDto, { ...VALID, durationMinutes }).messages).toContain(message);
  });

  it.each([0, 89.9, 99_999_999.99])('accepts the price %p', (price) => {
    expect(check(CreateServiceDto, { ...VALID, price }).messages).toEqual([]);
  });

  it.each([
    [-1, 'O preço não pode ser negativo'],
    [10.999, 'O preço deve ser um número com até 2 casas decimais'],
    [100_000_000, 'O preço deve ser no máximo 99999999.99'],
    ['250', 'O preço deve ser um número com até 2 casas decimais'],
  ])('rejects the price %p', (price, message) => {
    expect(check(CreateServiceDto, { ...VALID, price }).messages).toContain(message);
  });
});

describe('UpdateServiceDto', () => {
  it('accepts any subset of fields', () => {
    expect(check(UpdateServiceDto, { active: false }).messages).toEqual([]);
    expect(check(UpdateServiceDto, { price: 280.5, durationMinutes: 150 }).messages).toEqual([]);
  });

  it('validates the fields that were sent', () => {
    expect(check(UpdateServiceDto, { categoryId: 'abc' }).messages).toContain(
      'A categoria deve ser um ID (UUID) válido',
    );
  });
});

describe('ListServicesQueryDto', () => {
  it('reads the filters from the query string', () => {
    const { dto, messages } = check(ListServicesQueryDto, {
      search: ' color ',
      categoryId: CATEGORY_ID,
      active: 'false',
    });
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20, search: 'color', active: false });
  });

  it('rejects an invalid active filter or specialty id', () => {
    const { messages } = check(ListServicesQueryDto, { active: 'sim', specialtyId: '123' });
    expect(messages).toEqual(
      expect.arrayContaining([
        'O filtro active deve ser true ou false',
        'A especialidade deve ser um ID (UUID) válido',
      ]),
    );
  });
});
