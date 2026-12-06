import { BadRequestException } from '@nestjs/common';
import { UpdateCategoryDto } from '../../category/dto/update-category.dto';
import { SetWorkTimeRangesDto } from '../../professional/dto/work-time-ranges.dto';
import { CreateUserDto } from '../../user/dto/create-user.dto';
import { AppValidationPipe, INVALID_BODY } from './app-validation.pipe';

const pipe = new AppValidationPipe();

/** The messages of the 400 the pipe answers for the body. */
async function messagesFor(metatype: new () => object, body: unknown): Promise<unknown> {
  try {
    await pipe.transform(body, { type: 'body', metatype });
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return ((error as BadRequestException).getResponse() as { message: unknown }).message;
  }
  throw new Error('the body was accepted');
}

describe('AppValidationPipe', () => {
  it("doesn't put the path of a nested field before its message", async () => {
    const messages = await messagesFor(CreateUserDto, {
      name: 'Ana Souza',
      email: 'ana.souza@exemplo.com',
      role: 'PROFESSIONAL',
      professional: { specialtyIds: [], workDays: ['MONDAY'] },
    });

    expect(messages).toEqual(['Selecione ao menos uma especialidade']);
  });

  it('shows once a message repeated by the items of a list', async () => {
    const messages = await messagesFor(SetWorkTimeRangesDto, {
      timeRanges: [
        { startTime: '8h', endTime: '12:00' },
        { startTime: '13:00', endTime: '25:00' },
      ],
    });

    expect(messages).toEqual(['Horário inválido. Use o formato HH:MM (24 horas)']);
  });

  // With only optional fields the stand-in passes, and Nest answers "object is expected"
  it("answers in Portuguese when the body isn't an object", async () => {
    expect(await messagesFor(UpdateCategoryDto, [{ name: 'Cortes' }])).toEqual([INVALID_BODY]);
  });

  it('keeps whitelist and transform', async () => {
    const value = await pipe.transform(
      { timeRanges: [{ startTime: '08:00', endTime: '12:00' }], extra: true },
      { type: 'body', metatype: SetWorkTimeRangesDto },
    );

    expect(value).toBeInstanceOf(SetWorkTimeRangesDto);
    expect(value).not.toHaveProperty('extra');
  });
});
