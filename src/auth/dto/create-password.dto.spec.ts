import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreatePasswordDto } from './create-password.dto';

const TOKEN = 'a'.repeat(64);

const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreatePasswordDto, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('CreatePasswordDto (first access and password reset)', () => {
  it('accepts a valid password confirmed with the same value', () => {
    const { dto, messages } = validate({
      token: TOKEN,
      password: 'Cabelo@2026',
      confirmPassword: 'Cabelo@2026',
    });
    expect(messages).toEqual([]);
    expect(dto.confirmPassword).toBe('Cabelo@2026');
  });

  it('rejects a confirmation different from the password', () => {
    expect(
      validate({ token: TOKEN, password: 'Cabelo@2026', confirmPassword: 'Cabelo@2027' }).messages,
    ).toEqual(['As senhas não conferem']);
  });

  it('requires the confirmation when it is empty', () => {
    expect(
      validate({ token: TOKEN, password: 'Cabelo@2026', confirmPassword: '' }).messages,
    ).toEqual(['A confirmação de senha é obrigatória']);
  });

  it('requires the confirmation when it is absent (like the other required texts)', () => {
    const { messages } = validate({ token: TOKEN, password: 'Cabelo@2026' });
    expect(messages).toEqual([
      'A confirmação de senha é obrigatória',
      'A confirmação de senha deve ser um texto',
    ]);
    expect(messages).not.toContain('As senhas não conferem');
  });

  it('rejects a confirmation that is not a text', () => {
    expect(
      validate({ token: TOKEN, password: 'Cabelo@2026', confirmPassword: 2026 }).messages,
    ).toContain('A confirmação de senha deve ser um texto');
  });

  it('still applies the password rules when both fields are equal', () => {
    const { messages } = validate({ token: TOKEN, password: 'curta', confirmPassword: 'curta' });
    expect(messages).toContain('A senha deve ter pelo menos 8 caracteres');
    expect(messages).not.toContain('As senhas não conferem');
  });
});
