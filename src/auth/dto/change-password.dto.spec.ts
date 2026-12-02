import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ChangePasswordDto } from './change-password.dto';

const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(ChangePasswordDto, body);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('ChangePasswordDto (RN32)', () => {
  it('accepts a new password confirmed with the same value', () => {
    const { dto, messages } = validate({
      currentPassword: 'Cabelo2026',
      newPassword: 'Tesoura2027',
      confirmNewPassword: 'Tesoura2027',
    });
    expect(messages).toEqual([]);
    expect(dto.confirmNewPassword).toBe('Tesoura2027');
  });

  it('rejects a confirmation different from the new password', () => {
    expect(
      validate({
        currentPassword: 'Cabelo2026',
        newPassword: 'Tesoura2027',
        confirmNewPassword: 'Tesoura2028',
      }).messages,
    ).toEqual(['As senhas não conferem']);
  });

  it('compares the confirmation with the new password, not the current one', () => {
    expect(
      validate({
        currentPassword: 'Cabelo2026',
        newPassword: 'Tesoura2027',
        confirmNewPassword: 'Cabelo2026',
      }).messages,
    ).toEqual(['As senhas não conferem']);
  });

  it('requires the confirmation when it is empty', () => {
    expect(
      validate({
        currentPassword: 'Cabelo2026',
        newPassword: 'Tesoura2027',
        confirmNewPassword: '',
      }).messages,
    ).toEqual(['A confirmação da nova senha é obrigatória']);
  });

  it('requires the confirmation when it is absent, even if sent as confirmPassword', () => {
    const { messages } = validate({
      currentPassword: 'Cabelo2026',
      newPassword: 'Tesoura2027',
      confirmPassword: 'Tesoura2027',
    });
    expect(messages).toEqual([
      'A confirmação da nova senha é obrigatória',
      'A confirmação da nova senha deve ser um texto',
    ]);
    expect(messages).not.toContain('As senhas não conferem');
  });
});
