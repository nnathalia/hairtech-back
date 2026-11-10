import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateCategoryDto } from './create-category.dto';
import { ListCategoriesQueryDto } from './list-categories-query.dto';
import { UpdateCategoryDto } from './update-category.dto';

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) => {
  const dto = plainToInstance(cls, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('CreateCategoryDto', () => {
  it.each([
    'Cabelo',
    'Unhas & Pés',
    'Barba/Bigode',
    'Coloração (tintura)',
    'Estética Facial - Pele',
    'Depilação a laser 2.0',
    "Pé d'água",
  ])('accepts the name "%s"', (name) => {
    expect(check(CreateCategoryDto, { name }).messages).toEqual([]);
  });

  it('normalizes spaces in the name and trims the description', () => {
    const { dto } = check(CreateCategoryDto, {
      name: '  Unhas   &  Pés ',
      description: '  Manicure e pedicure.  ',
    });
    expect(dto.name).toBe('Unhas & Pés');
    expect(dto.description).toBe('Manicure e pedicure.');
  });

  it('requires a name', () => {
    expect(check(CreateCategoryDto, {}).messages).toContain('O nome é obrigatório');
  });

  it.each(['<script>', 'Cabelo #1', 'Cabelo_novo', '2024', '---'])(
    'rejects the name "%s"',
    (name) => {
      expect(check(CreateCategoryDto, { name }).messages).toContain(
        'Nome com caracteres inválidos',
      );
    },
  );

  it('limits the name to 80 and the description to 255 characters', () => {
    const { messages } = check(CreateCategoryDto, {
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

describe('UpdateCategoryDto', () => {
  it('accepts any subset of fields, and null to clear the description', () => {
    expect(check(UpdateCategoryDto, { name: 'Cabelo e Penteados' }).messages).toEqual([]);
    expect(check(UpdateCategoryDto, { description: null }).messages).toEqual([]);
  });
});

describe('ListCategoriesQueryDto', () => {
  it('reuses the shared pagination (page 1, 20 items by default)', () => {
    const { dto, messages } = check(ListCategoriesQueryDto, { search: ' unha ' });
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20, search: 'unha' });
  });

  it('rejects an invalid page size', () => {
    expect(check(ListCategoriesQueryDto, { limit: '0' }).messages).toContain(
      'O limite deve ser maior ou igual a 1',
    );
  });
});
