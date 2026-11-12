import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';
import {
  IsCatalogDescription,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';
import {
  CATEGORY_DESCRIPTION_MAX_LENGTH,
  CATEGORY_NAME_DOC,
  CATEGORY_NAME_MAX_LENGTH,
} from './create-category.dto';

/** Every field is optional, but at least one must be sent (checked in CategoryService.update). */
export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'Cabelo e Penteados', ...CATEGORY_NAME_DOC })
  @IsOptional()
  @IsCatalogName(CATEGORY_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    example: 'Cortes, escovas e penteados.',
    maxLength: CATEGORY_DESCRIPTION_MAX_LENGTH,
    nullable: true,
    type: String,
    description: 'Envie null para apagar.',
  })
  @IsCatalogDescription(CATEGORY_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
}
