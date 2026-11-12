import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CATALOG_NAME_DESCRIPTION,
  CATALOG_NAME_MIN_LENGTH,
  IsCatalogDescription,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';

export const CATEGORY_NAME_MAX_LENGTH = 80;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 255;

export const CATEGORY_NAME_DOC = {
  minLength: CATALOG_NAME_MIN_LENGTH,
  maxLength: CATEGORY_NAME_MAX_LENGTH,
  description:
    `${CATALOG_NAME_DESCRIPTION} Único: maiúsculas e acentos não diferenciam ` +
    '("Cabelo", "cabelo" e "Cábelo" são o mesmo nome).',
};

export class CreateCategoryDto {
  @ApiProperty({ example: 'Cabelo', ...CATEGORY_NAME_DOC })
  @IsCatalogName(CATEGORY_NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    example: 'Cortes, escovas, hidratação e coloração.',
    maxLength: CATEGORY_DESCRIPTION_MAX_LENGTH,
    nullable: true,
    type: String,
  })
  @IsCatalogDescription(CATEGORY_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
}
