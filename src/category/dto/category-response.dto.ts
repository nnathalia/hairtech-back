import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import type { Category } from '../../db/schema';

export class CategoryResponseDto {
  @ApiProperty({ example: '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63' })
  id: string;

  @ApiProperty({ example: 'Cabelo' })
  name: string;

  @ApiProperty({
    example: 'Cortes, escovas, hidratação e coloração.',
    nullable: true,
    type: String,
  })
  description: string | null;
}

export class CategoryListResponseDto {
  @ApiProperty({ type: [CategoryResponseDto] })
  data: CategoryResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export function toCategoryResponse(category: Category): CategoryResponseDto {
  const { id, name, description } = category;
  return { id, name, description };
}
