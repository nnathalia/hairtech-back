import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { IsCatalogName } from '../../common/validators/is-catalog-name.decorator';
import {
  IsCategoryId,
  IsDurationMinutes,
  IsPrice,
  IsSpecialtyId,
  SERVICE_MAX_DURATION,
  SERVICE_MAX_PRICE,
  SERVICE_MIN_DURATION,
  SERVICE_NAME_DOC,
  SERVICE_NAME_MAX_LENGTH,
} from './create-service.dto';

/** Every field is optional, but at least one must be sent (checked in ServiceService.update). */
export class UpdateServiceDto {
  @ApiPropertyOptional({ example: 'Coloração e Hidratação', ...SERVICE_NAME_DOC })
  @IsOptional()
  @IsCatalogName(SERVICE_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({ example: '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63', format: 'uuid' })
  @IsOptional()
  @IsCategoryId()
  categoryId?: string;

  @ApiPropertyOptional({ example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f', format: 'uuid' })
  @IsOptional()
  @IsSpecialtyId()
  specialtyId?: string;

  @ApiPropertyOptional({
    example: 150,
    minimum: SERVICE_MIN_DURATION,
    maximum: SERVICE_MAX_DURATION,
    description: 'Duração em minutos',
  })
  @IsOptional()
  @IsDurationMinutes()
  durationMinutes?: number;

  @ApiPropertyOptional({ example: 280.5, minimum: 0, maximum: SERVICE_MAX_PRICE })
  @IsOptional()
  @IsPrice()
  price?: number;

  @ApiPropertyOptional({
    example: false,
    description: 'false inativa o serviço sem excluí-lo',
  })
  @IsOptional()
  @IsBoolean({ message: 'O status deve ser true ou false' })
  active?: boolean;
}
