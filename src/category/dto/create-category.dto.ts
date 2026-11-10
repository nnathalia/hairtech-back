import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { trimString } from '../../common/transforms';
import {
  CATALOG_NAME_DESCRIPTION,
  CATALOG_NAME_MIN_LENGTH,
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

/** Shared rules for the optional description (null clears it on update). */
export function IsCategoryDescription(): PropertyDecorator {
  return (target, key) => {
    IsOptional()(target, key);
    Transform(trimString)(target, key);
    IsString({ message: 'A descrição deve ser um texto' })(target, key);
    MaxLength(CATEGORY_DESCRIPTION_MAX_LENGTH, {
      message: `A descrição deve ter no máximo ${CATEGORY_DESCRIPTION_MAX_LENGTH} caracteres`,
    })(target, key);
  };
}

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
  @IsCategoryDescription()
  description?: string | null;
}
