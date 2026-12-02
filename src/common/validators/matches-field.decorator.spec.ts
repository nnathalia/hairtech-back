import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsNotEmpty, validateSync } from 'class-validator';
import { MatchesField } from './matches-field.decorator';

class PasswordBody {
  password: string;

  @IsNotEmpty({ message: 'A confirmação é obrigatória' })
  @MatchesField('password')
  confirmPassword: string;
}

class CodeBody {
  code: string;

  @MatchesField('code', { message: 'Os códigos não conferem' })
  confirmCode: string;
}

const messagesOf = <T extends object>(cls: new () => T, body: Record<string, unknown>) =>
  validateSync(plainToInstance(cls, body)).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );

describe('MatchesField', () => {
  it('accepts a value equal to the other field', () => {
    expect(
      messagesOf(PasswordBody, { password: 'Cabelo@2026', confirmPassword: 'Cabelo@2026' }),
    ).toEqual([]);
  });

  it.each([
    ['a different value', 'Cabelo@2027'],
    ['another letter case', 'cabelo@2026'],
    ['extra spaces', ' Cabelo@2026 '],
    ['another type', 2026],
  ])('rejects %s with "As senhas não conferem"', (_label, confirmPassword) => {
    expect(messagesOf(PasswordBody, { password: 'Cabelo@2026', confirmPassword })).toEqual([
      'As senhas não conferem',
    ]);
  });

  it('rejects a confirmation when the other field is missing', () => {
    expect(messagesOf(PasswordBody, { confirmPassword: 'Cabelo@2026' })).toEqual([
      'As senhas não conferem',
    ]);
  });

  it.each([
    ['absent', undefined],
    ['null', null],
    ['empty', ''],
  ])('leaves an %s value to the required rule (a single message)', (_label, confirmPassword) => {
    expect(messagesOf(PasswordBody, { password: 'Cabelo@2026', confirmPassword })).toEqual([
      'A confirmação é obrigatória',
    ]);
  });

  it('accepts a custom message', () => {
    expect(messagesOf(CodeBody, { code: '1234', confirmCode: '4321' })).toEqual([
      'Os códigos não conferem',
    ]);
  });
});
