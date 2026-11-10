import { isValidPhoneBR, normalizePhoneBR } from './is-phone-br.decorator';

describe('normalizePhoneBR', () => {
  it.each([
    ['(11) 98765-4321', '11987654321'],
    ['11 98765 4321', '11987654321'],
    ['11987654321', '11987654321'],
    ['+55 (11) 98765-4321', '11987654321'],
    ['5511987654321', '11987654321'],
    ['(21) 3456-7890', '2134567890'],
    ['+55 21 3456.7890', '2134567890'],
  ])('normalizes "%s" to "%s"', (input, expected) => {
    expect(normalizePhoneBR(input)).toBe(expected);
  });

  it.each(['11 9876-abcd', 'tel: 11987654321', '<script>', '11#987654321'])(
    'rejects "%s" (invalid characters)',
    (input) => {
      expect(normalizePhoneBR(input)).toBeNull();
    },
  );
});

describe('isValidPhoneBR', () => {
  it.each(['11987654321', '2134567890', '85999998888', '6132345678'])('accepts %s', (digits) => {
    expect(isValidPhoneBR(digits)).toBe(true);
  });

  it.each([
    ['without area code', '987654321'],
    ['area code starting with 0', '01987654321'],
    ['area code ending with 0', '10987654321'],
    ['mobile not starting with 9', '11887654321'],
    ['landline starting with 1', '1114567890'],
    ['too long', '119876543210'],
    ['too short', '119876'],
  ])('rejects a phone %s', (_label, digits) => {
    expect(isValidPhoneBR(digits)).toBe(false);
  });
});
