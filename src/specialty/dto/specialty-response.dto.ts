import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import type { Specialty } from '../../db/schema';

export class SpecialtyResponseDto {
  @ApiProperty({ example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f' })
  id: string;

  @ApiProperty({ example: 'Colorista' })
  name: string;

  @ApiProperty({
    example: 'Coloração, mechas, luzes e correção de cor.',
    nullable: true,
    type: String,
  })
  description: string | null;
}

export class SpecialtyListResponseDto {
  @ApiProperty({ type: [SpecialtyResponseDto] })
  data: SpecialtyResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export function toSpecialtyResponse(specialty: Specialty): SpecialtyResponseDto {
  const { id, name, description } = specialty;
  return { id, name, description };
}
