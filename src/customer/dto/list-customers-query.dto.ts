import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { trimString } from '../../common/transforms';

export const CUSTOMER_SORTS = ['name', 'lastVisit'] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

export class ListCustomersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: CUSTOMER_SORTS,
    default: 'name',
    description:
      'Ordem da lista. name: alfabética. lastVisit: última visita, da mais recente para a ' +
      'mais antiga; quem nunca concluiu uma visita vem no fim, em ordem alfabética.',
  })
  @IsOptional()
  @IsIn(CUSTOMER_SORTS, {
    message: `A ordenação deve ser uma destas: ${CUSTOMER_SORTS.join(', ')}`,
  })
  sort: CustomerSort = 'name';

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
