import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  IsCatalogDescription,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';
import {
  SPECIALTY_DESCRIPTION_MAX_LENGTH,
  SPECIALTY_NAME_DOC,
  SPECIALTY_NAME_MAX_LENGTH,
} from './create-specialty.dto';

/** Every field is optional, but at least one must be sent (checked in SpecialtyService.update). */
export class UpdateSpecialtyDto {
  @ApiPropertyOptional({ example: 'Colorista e Visagista', ...SPECIALTY_NAME_DOC })
  @IsOptional()
  @IsCatalogName(SPECIALTY_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    example: 'Coloração, mechas e visagismo.',
    maxLength: SPECIALTY_DESCRIPTION_MAX_LENGTH,
    nullable: true,
    type: String,
    description: 'Envie null para apagar.',
  })
  @IsCatalogDescription(SPECIALTY_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
}
