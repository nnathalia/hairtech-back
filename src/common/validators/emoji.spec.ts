import { containsEmoji } from './emoji';

describe('containsEmoji', () => {
  it.each([
    ['simple emoji', 'Ana 😀'],
    ['skin tone', 'Oi 👍🏽'],
    ['flag', 'Brasil 🇧🇷'],
    ['keycap', 'Número 1️⃣'],
    ['ZWJ sequence', 'Dev 👩‍💻'],
    ['symbol with variation selector', 'Coração ❤️'],
  ])('detects %s', (_label, value) => {
    expect(containsEmoji(value)).toBe(true);
  });

  it.each([
    'Ana Souza',
    "João D'Ávila",
    'Zoë Åström',
    'Cabelo@2026!#$%&*',
    'ana@teste.com',
    '12345',
  ])('accepts "%s"', (value) => {
    expect(containsEmoji(value)).toBe(false);
  });
});
