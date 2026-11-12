import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateSpecialtyDto } from './create-specialty.dto';
import { ListSpecialtiesQueryDto } from './list-specialties-query.dto';
import { UpdateSpecialtyDto } from './update-specialty.dto';

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) => {
  const dto = plainToInstance(cls, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('CreateSpecialtyDto', () => {
  it.each([
    'Colorista',
    'Manicure & Pedicure',
    'Cabeleireiro(a)',
    'Barbeiro/Visagista',
    'Esteticista - Facial',
    'Depilação a laser 2.0',
  ])('accepts the name "%s"', (name) => {
    expect(check(CreateSpecialtyDto, { name }).messages).toEqual([]);
  });

  it('normalizes spaces in the name and trims the description', () => {
    const { dto } = check(CreateSpecialtyDto, {
      name: '  Manicure   &  Pedicure ',
      description: '  Unhas das mãos e dos pés.  ',
    });
    expect(dto.name).toBe('Manicure & Pedicure');
    expect(dto.description).toBe('Unhas das mãos e dos pés.');
  });

  it('requires a name', () => {
    expect(check(CreateSpecialtyDto, {}).messages).toContain('O nome é obrigatório');
  });

  it.each(['<b>', 'Colorista #1', 'Colorista_senior', '123', '---'])(
    'rejects the name "%s"',
    (name) => {
      expect(check(CreateSpecialtyDto, { name }).messages).toContain(
        'Nome com caracteres inválidos',
      );
    },
  );

  it('limits the name to 80 and the description to 255 characters', () => {
    const { messages } = check(CreateSpecialtyDto, {
      name: 'a'.repeat(81),
      description: 'a'.repeat(256),
    });
    expect(messages).toEqual(
      expect.arrayContaining([
        'O nome deve ter no máximo 80 caracteres',
        'A descrição deve ter no máximo 255 caracteres',
      ]),
    );
  });
});

describe('UpdateSpecialtyDto', () => {
  it('accepts any subset of fields, and null to clear the description', () => {
    expect(check(UpdateSpecialtyDto, { name: 'Colorista e Visagista' }).messages).toEqual([]);
    expect(check(UpdateSpecialtyDto, { description: null }).messages).toEqual([]);
  });
});

describe('ListSpecialtiesQueryDto', () => {
  it('reuses the shared pagination (page 1, 20 items by default)', () => {
    const { dto, messages } = check(ListSpecialtiesQueryDto, { search: ' color ' });
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20, search: 'color' });
  });

  it('rejects an invalid page size', () => {
    expect(check(ListSpecialtiesQueryDto, { limit: '0' }).messages).toContain(
      'O limite deve ser maior ou igual a 1',
    );
  });
});
