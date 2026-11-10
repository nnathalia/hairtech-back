import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { trimString } from '../../common/transforms';

export class ListCustomersQueryDto extends PaginationQueryDto {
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
}
