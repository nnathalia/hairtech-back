import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { trimString } from './create-customer.dto';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export class ListCustomersQueryDto {
  @ApiPropertyOptional({
    example: 'mariana',
    description:
      'Busca por parte do nome ou do telefone. No nome, ignora maiúsculas e acentos ' +
      '("joao" encontra "João"). No telefone, ignora a formatação.',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'A busca deve ser um texto' })
  @MaxLength(120, { message: 'A busca deve ter no máximo 120 caracteres' })
  search?: string;

  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro' })
  @Min(1, { message: 'A página deve ser maior ou igual a 1' })
  page: number = 1;

  @ApiPropertyOptional({
    example: DEFAULT_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE,
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro' })
  @Min(1, { message: 'O limite deve ser maior ou igual a 1' })
  @Max(MAX_PAGE_SIZE, { message: `O limite deve ser no máximo ${MAX_PAGE_SIZE}` })
  limit: number = DEFAULT_PAGE_SIZE;
}
