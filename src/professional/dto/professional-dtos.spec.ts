import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { CreateUserDto } from '../../user/dto/create-user.dto';
import { UpdateUserDto } from '../../user/dto/update-user.dto';

const COLORISTA = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';
const MANICURE = '3d678f3a-906f-47a8-af17-f44609d4e025';

const KENJI = {
  name: 'Kenji Kishimoto',
  email: 'kenji.kishimoto@exemplo.com',
  role: 'PROFESSIONAL',
  professional: { specialtyIds: [COLORISTA, MANICURE], workDays: [1, 2, 3, 4, 5, 6] },
};

// Messages of nested objects come in "children"
const messagesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap((e) => [...Object.values(e.constraints ?? {}), ...messagesOf(e.children ?? [])]);

const check = <T extends object>(cls: new () => T, body: Record<string, unknown>) =>
  messagesOf(validateSync(plainToInstance(cls, body), { whitelist: true }));

describe('CreateUserDto with a professional', () => {
  it('accepts a professional with specialties and work days', () => {
    expect(check(CreateUserDto, KENJI)).toEqual([]);
  });

  it('requires the professional data for the PROFESSIONAL role', () => {
    expect(check(CreateUserDto, { ...KENJI, professional: undefined })).toContain(
      'O perfil Profissional exige especialidades e dias de atendimento (campo professional)',
    );
  });

  it('does not require it for the other roles', () => {
    expect(
      check(CreateUserDto, { ...KENJI, role: 'RECEPTIONIST', professional: undefined }),
    ).toEqual([]);
  });

  it('requires at least one specialty and one work day', () => {
    expect(
      check(CreateUserDto, { ...KENJI, professional: { specialtyIds: [], workDays: [] } }),
    ).toEqual(
      expect.arrayContaining([
        'Selecione ao menos uma especialidade',
        'Selecione ao menos um dia de atendimento',
      ]),
    );
  });

  it('rejects repeated or invalid specialties', () => {
    const repeated = { specialtyIds: [COLORISTA, COLORISTA], workDays: [1] };
    expect(check(CreateUserDto, { ...KENJI, professional: repeated })).toContain(
      'Há especialidades repetidas',
    );
    const invalid = { specialtyIds: ['abc'], workDays: [1] };
    expect(check(CreateUserDto, { ...KENJI, professional: invalid })).toContain(
      'Cada especialidade deve ser um ID (UUID) válido',
    );
  });

  it.each([[[7]], [[-1]], [[1.5]], [['1']]])('rejects the work days %p', (workDays) => {
    expect(
      check(CreateUserDto, { ...KENJI, professional: { specialtyIds: [COLORISTA], workDays } }),
    ).toContain('Cada dia de atendimento deve ser um número de 0 (domingo) a 6 (sábado)');
  });

  it('rejects repeated work days', () => {
    expect(
      check(CreateUserDto, {
        ...KENJI,
        professional: { specialtyIds: [COLORISTA], workDays: [1, 1] },
      }),
    ).toContain('Há dias de atendimento repetidos');
  });
});

describe('UpdateUserDto with a professional', () => {
  it('accepts either list alone', () => {
    expect(check(UpdateUserDto, { professional: { specialtyIds: [COLORISTA] } })).toEqual([]);
    expect(check(UpdateUserDto, { professional: { workDays: [0, 6] } })).toEqual([]);
  });

  it('validates the lists that were sent', () => {
    expect(check(UpdateUserDto, { professional: { workDays: [] } })).toContain(
      'Selecione ao menos um dia de atendimento',
    );
  });
});
