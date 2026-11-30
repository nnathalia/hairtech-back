import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateUserDto } from './update-user.dto';

const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(UpdateUserDto, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('UpdateUserDto', () => {
  it('accepts any subset of the editable fields', () => {
    expect(validate({ name: 'Ana Souza Lima' }).messages).toEqual([]);
    expect(validate({ email: 'Ana.Lima@Exemplo.com' }).messages).toEqual([]);
    expect(validate({ active: false }).messages).toEqual([]);
    expect(validate({}).messages).toEqual([]);
  });

  it('normalizes name and e-mail like the create DTO', () => {
    const { dto } = validate({ name: '  Ana   Lima ', email: ' Ana.Lima@Exemplo.com ' });
    expect(dto.name).toBe('Ana Lima');
    expect(dto.email).toBe('ana.lima@exemplo.com');
  });

  it('applies the same rules as create user', () => {
    expect(validate({ name: 'Ana 2' }).messages).toContain('Nome com caracteres inválidos');
    expect(validate({ email: 'joão@exemplo.com' }).messages).toContain(
      'E-mail com caracteres inválidos',
    );
  });

  it('does not accept a password: the admin never sets it (RN03)', () => {
    const { dto, messages } = validate({ name: 'Ana Souza', password: 'Tesoura2027' });
    expect(messages).toEqual([]);
    expect(dto).not.toHaveProperty('password');
  });

  it('only accepts a boolean status', () => {
    expect(validate({ active: 'false' }).messages).toContain('Status inválido');
    expect(validate({ active: 0 }).messages).toContain('Status inválido');
  });

  it('does not accept a role change', () => {
    const { dto } = validate({ name: 'Ana Souza', role: 'ADMIN' });
    expect(dto).not.toHaveProperty('role');
  });
});
