import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { CreateUserDto } from '../../user/dto/create-user.dto';
import { UpdateUserDto } from '../../user/dto/update-user.dto';

const COLORISTA = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';
const MANICURE = '3d678f3a-906f-47a8-af17-f44609d4e025';
const INTEGRAL = '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c';
const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const KENJI = {
  name: 'Kenji Kishimoto',
  email: 'kenji.kishimoto@exemplo.com',
  role: 'PROFESSIONAL',
  professional: {
    specialtyIds: [COLORISTA, MANICURE],
    workDays: WEEKDAYS,
    defaultShiftId: INTEGRAL,
  },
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
      'O perfil Profissional exige especialidades, dias de atendimento e turno padrão (campo professional)',
    );
  });

  it('does not require it for the other roles', () => {
    expect(
      check(CreateUserDto, { ...KENJI, role: 'RECEPTIONIST', professional: undefined }),
    ).toEqual([]);
  });

  it('requires at least one specialty and one work day', () => {
    expect(
      check(CreateUserDto, {
        ...KENJI,
        professional: { specialtyIds: [], workDays: [], defaultShiftId: INTEGRAL },
      }),
    ).toEqual(
      expect.arrayContaining([
        'Selecione ao menos uma especialidade',
        'Selecione ao menos um dia de atendimento',
      ]),
    );
  });

  it('rejects repeated or invalid specialties', () => {
    const repeated = {
      specialtyIds: [COLORISTA, COLORISTA],
      workDays: ['MONDAY'],
      defaultShiftId: INTEGRAL,
    };
    expect(check(CreateUserDto, { ...KENJI, professional: repeated })).toContain(
      'Há especialidades repetidas',
    );
    const invalid = { specialtyIds: ['abc'], workDays: ['MONDAY'], defaultShiftId: INTEGRAL };
    expect(check(CreateUserDto, { ...KENJI, professional: invalid })).toContain(
      'Cada especialidade deve ser um ID (UUID) válido',
    );
  });

  it.each([[[1]], [['monday']], [['SEGUNDA']], [[0]]])('rejects the work days %p', (workDays) => {
    expect(
      check(CreateUserDto, {
        ...KENJI,
        professional: { specialtyIds: [COLORISTA], workDays, defaultShiftId: INTEGRAL },
      }),
    ).toContain(
      'Cada dia de atendimento deve ser um destes: MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY',
    );
  });

  it('rejects repeated work days', () => {
    expect(
      check(CreateUserDto, {
        ...KENJI,
        professional: {
          specialtyIds: [COLORISTA],
          workDays: ['MONDAY', 'MONDAY'],
          defaultShiftId: INTEGRAL,
        },
      }),
    ).toContain('Há dias de atendimento repetidos');
  });

  it('requires a valid default shift', () => {
    const { defaultShiftId: _, ...withoutShift } = KENJI.professional;
    expect(check(CreateUserDto, { ...KENJI, professional: withoutShift })).toContain(
      'O turno padrão deve ser um ID (UUID) válido',
    );
    expect(
      check(CreateUserDto, {
        ...KENJI,
        professional: { ...KENJI.professional, defaultShiftId: 'x' },
      }),
    ).toContain('O turno padrão deve ser um ID (UUID) válido');
  });
});

describe('UpdateUserDto with a professional', () => {
  it('accepts each field alone', () => {
    expect(check(UpdateUserDto, { professional: { specialtyIds: [COLORISTA] } })).toEqual([]);
    expect(check(UpdateUserDto, { professional: { workDays: ['SATURDAY', 'SUNDAY'] } })).toEqual(
      [],
    );
    expect(check(UpdateUserDto, { professional: { defaultShiftId: INTEGRAL } })).toEqual([]);
  });

  it('validates the lists that were sent', () => {
    expect(check(UpdateUserDto, { professional: { workDays: [] } })).toContain(
      'Selecione ao menos um dia de atendimento',
    );
  });
});
