import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { trimString } from '../../common/transforms';

export class ListSpecialtiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    example: 'color',
    description:
      'Busca por parte do nome, ignorando maiúsculas e acentos ("estetica" encontra "Esteticista").',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'A busca deve ser um texto' })
  @MaxLength(80, { message: 'A busca deve ter no máximo 80 caracteres' })
  search?: string;
}
