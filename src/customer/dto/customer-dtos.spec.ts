import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateCustomerDto } from './create-customer.dto';
import { ListCustomersQueryDto } from './list-customers-query.dto';
import { UpdateCustomerDto } from './update-customer.dto';

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) => {
  const dto = plainToInstance(cls, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('CreateCustomerDto', () => {
  const valid = { name: 'Mariana Costa', phone: '(11) 98765-4321' };

  it('accepts name and phone only (birth date and notes are optional)', () => {
    const { dto, messages } = check(CreateCustomerDto, valid);
    expect(messages).toEqual([]);
    expect(dto.phone).toBe('11987654321');
  });

  it('accepts every field', () => {
    const { messages } = check(CreateCustomerDto, {
      ...valid,
      birthDate: '1990-05-17',
      notes: '  Prefere atendimento pela manhã.  ',
    });
    expect(messages).toEqual([]);
  });

  it('requires name and phone', () => {
    const { messages } = check(CreateCustomerDto, {});
    expect(messages).toEqual(
      expect.arrayContaining(['O nome é obrigatório', 'O telefone é obrigatório']),
    );
  });

  it('rejects invalid phones', () => {
    expect(check(CreateCustomerDto, { ...valid, phone: '98765-4321' }).messages).toContain(
      'Telefone inválido. Informe DDD e número, ex.: (11) 98765-4321',
    );
    expect(check(CreateCustomerDto, { ...valid, phone: '11 9876-abcd' }).messages).toContain(
      'Telefone com caracteres inválidos',
    );
  });

  it.each(['17/05/1990', '1990-02-30', '1990-13-01', 'ontem'])(
    'rejects the malformed birth date "%s"',
    (birthDate) => {
      expect(check(CreateCustomerDto, { ...valid, birthDate }).messages).toContain(
        'Data de nascimento inválida. Use o formato AAAA-MM-DD',
      );
    },
  );

  it.each(['1899-12-31', '2999-01-01'])('rejects the out-of-range birth date %s', (birthDate) => {
    expect(check(CreateCustomerDto, { ...valid, birthDate }).messages).toContain(
      'A data de nascimento não pode ser no futuro nem antes de 1900',
    );
  });

  it('limits notes to 1000 characters', () => {
    expect(check(CreateCustomerDto, { ...valid, notes: 'a'.repeat(1001) }).messages).toContain(
      'As observações devem ter no máximo 1000 caracteres',
    );
  });
});

describe('UpdateCustomerDto', () => {
  it('accepts any subset of fields', () => {
    expect(check(UpdateCustomerDto, { name: 'Mariana Silva' }).messages).toEqual([]);
    expect(check(UpdateCustomerDto, { phone: '21 3456-7890' }).messages).toEqual([]);
  });

  it('accepts null to clear birth date and notes', () => {
    expect(check(UpdateCustomerDto, { birthDate: null, notes: null }).messages).toEqual([]);
  });
});

describe('ListCustomersQueryDto', () => {
  it('defaults to page 1 with 20 items', () => {
    const { dto, messages } = check(ListCustomersQueryDto, {});
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20, sort: 'name' });
  });

  it('accepts sorting by name or by last visit', () => {
    expect(check(ListCustomersQueryDto, { sort: 'name' }).messages).toEqual([]);
    const { dto, messages } = check(ListCustomersQueryDto, { sort: 'lastVisit' });
    expect(messages).toEqual([]);
    expect(dto.sort).toBe('lastVisit');
  });

  it('rejects an unknown sort', () => {
    expect(check(ListCustomersQueryDto, { sort: 'visits' }).messages).toContain(
      'A ordenação deve ser uma destas: name, lastVisit',
    );
  });

  it('converts query string numbers', () => {
    const { dto } = check(ListCustomersQueryDto, { page: '3', limit: '50', search: ' mari ' });
    expect(dto).toMatchObject({ page: 3, limit: 50, search: 'mari' });
  });

  it.each([
    [{ page: '0' }, 'A página deve ser maior ou igual a 1'],
    [{ page: 'abc' }, 'A página deve ser um número inteiro'],
    [{ limit: '101' }, 'O limite deve ser no máximo 100'],
  ])('rejects %j', (query, message) => {
    expect(check(ListCustomersQueryDto, query).messages).toContain(message);
  });
});
