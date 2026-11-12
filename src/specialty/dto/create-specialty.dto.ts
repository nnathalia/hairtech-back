import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CATALOG_NAME_DESCRIPTION,
  CATALOG_NAME_MIN_LENGTH,
  IsCatalogDescription,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';

export const SPECIALTY_NAME_MAX_LENGTH = 80;
export const SPECIALTY_DESCRIPTION_MAX_LENGTH = 255;

export const SPECIALTY_NAME_DOC = {
  minLength: CATALOG_NAME_MIN_LENGTH,
  maxLength: SPECIALTY_NAME_MAX_LENGTH,
  description:
    `${CATALOG_NAME_DESCRIPTION} Único: maiúsculas e acentos não diferenciam ` +
    '("Colorista", "colorista" e "Colorísta" são o mesmo nome).',
};

export class CreateSpecialtyDto {
  @ApiProperty({ example: 'Colorista', ...SPECIALTY_NAME_DOC })
  @IsCatalogName(SPECIALTY_NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    example: 'Coloração, mechas, luzes e correção de cor.',
    maxLength: SPECIALTY_DESCRIPTION_MAX_LENGTH,
    nullable: true,
    type: String,
  })
  @IsCatalogDescription(SPECIALTY_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
}
