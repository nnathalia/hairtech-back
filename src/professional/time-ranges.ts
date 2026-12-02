import { BadRequestException } from '@nestjs/common';
import {
  describeRanges,
  findOverlap,
  minutesOfDay,
  sortRanges,
  type TimeRange,
} from '../appointment/work-hours';

/**
 * The ranges sent in a body, in order of start, once they pass the rules shared by a work day
 * and the default shift (RN24): each one ends after it starts, and none overlaps another (one
 * may start exactly when the previous one ends). Answers 400 otherwise.
 */
export function toValidRanges(
  input: readonly { startTime: string; endTime: string }[],
): TimeRange[] {
  const ranges = sortRanges(input.map((range) => ({ start: range.startTime, end: range.endTime })));
  for (const range of ranges) {
    if (minutesOfDay(range.end) <= minutesOfDay(range.start)) {
      throw new BadRequestException(
        `A faixa ${describeRanges([range])} termina antes de começar. O fim deve ser depois do início`,
      );
    }
  }
  const overlap = findOverlap(ranges);
  if (overlap) {
    throw new BadRequestException(
      `As faixas ${describeRanges(overlap).replace(', ', ' e ')} se sobrepõem. Uma faixa pode ` +
        'começar quando a anterior termina, mas não antes',
    );
  }
  return ranges;
}
