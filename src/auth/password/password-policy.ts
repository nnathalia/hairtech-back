import { containsEmoji } from '../../common/validators/emoji';

/**
 * Password rules: at least 8 characters, one uppercase letter, one number and one special character.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignores anything past 72 bytes

// bcrypt cost factor. Use the same value everywhere so response times don't differ
export const BCRYPT_ROUNDS = 12;

export const PASSWORD_RULES: { name: string; pattern: RegExp; message: string }[] = [
  {
    name: 'passwordUppercase',
    pattern: /\p{Lu}/u,
    message: 'A senha deve ter pelo menos uma letra maiúscula',
  },
  { name: 'passwordNumber', pattern: /\d/, message: 'A senha deve ter pelo menos um número' },
  {
    name: 'passwordSpecial',
    pattern: /[^\p{L}\p{N}\s]/u,
    message: 'A senha deve ter pelo menos um caractere especial (ex.: ! @ # $ %)',
  },
];

/** Returns the list of problems with the password (empty when it follows every rule). */
export function checkPasswordStrength(password: string): string[] {
  const errors: string[] = [];

  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.push(`A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres`);
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    errors.push(`A senha é longa demais (máximo de ${PASSWORD_MAX_BYTES} bytes)`);
  }
  if (containsEmoji(password)) {
    errors.push('A senha não pode conter emojis');
  }
  for (const rule of PASSWORD_RULES) {
    if (!rule.pattern.test(password)) errors.push(rule.message);
  }

  return errors;
}
