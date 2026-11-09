import { checkPasswordStrength } from './password-policy';

describe('checkPasswordStrength', () => {
  it.each(['Cabelo@2026', 'Ação#2026', 'Minha Senha 1!', 'Xk9#mP2$'])(
    'accepts "%s"',
    (password) => {
      expect(checkPasswordStrength(password)).toEqual([]);
    },
  );

  it('requires at least 8 characters', () => {
    expect(checkPasswordStrength('Ab@1')).toContain('A senha deve ter pelo menos 8 caracteres');
  });

  it('requires an uppercase letter, a number and a special character', () => {
    expect(checkPasswordStrength('senhafraca')).toEqual([
      'A senha deve ter pelo menos uma letra maiúscula',
      'A senha deve ter pelo menos um número',
      'A senha deve ter pelo menos um caractere especial (ex.: ! @ # $ %)',
    ]);
  });

  it('rejects emojis', () => {
    expect(checkPasswordStrength('Cabelo@2026🔥')).toContain('A senha não pode conter emojis');
  });

  it('rejects passwords over 72 bytes (bcrypt limit)', () => {
    expect(checkPasswordStrength(`Aa1!${'ã'.repeat(40)}`)).toContain(
      'A senha é longa demais (máximo de 72 bytes)',
    );
  });
});
