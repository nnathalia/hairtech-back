import { ApiProperty } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';

export class ServiceCategoryDto {
  @ApiProperty({ example: '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63' })
  id: string;

  @ApiProperty({ example: 'Cabelo' })
  name: string;
}

export class ServiceSpecialtyDto {
  @ApiProperty({ example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f' })
  id: string;

  @ApiProperty({ example: 'Colorista' })
  name: string;
}

export class ServiceResponseDto {
  @ApiProperty({ example: 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04' })
  id: string;

  @ApiProperty({ example: 'Coloração completa' })
  name: string;

  @ApiProperty({ type: ServiceCategoryDto })
  category: ServiceCategoryDto;

  @ApiProperty({ type: ServiceSpecialtyDto })
  specialty: ServiceSpecialtyDto;

  @ApiProperty({ example: 120, description: 'Duração em minutos' })
  durationMinutes: number;

  @ApiProperty({ example: 250, description: 'Preço em reais' })
  price: number;

  @ApiProperty({ example: true })
  active: boolean;
}

export class ServiceListResponseDto {
  @ApiProperty({ type: [ServiceResponseDto] })
  data: ServiceResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
