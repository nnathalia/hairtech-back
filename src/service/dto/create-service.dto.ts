import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';
import {
  CATALOG_NAME_DESCRIPTION,
  CATALOG_NAME_MIN_LENGTH,
  IsCatalogName,
} from '../../common/validators/is-catalog-name.decorator';

export const SERVICE_NAME_MAX_LENGTH = 120;
export const SERVICE_MIN_DURATION = 1;
// One day: longer than any single salon service
export const SERVICE_MAX_DURATION = 1440;
// numeric(10,2): 8 digits before the decimal point
export const SERVICE_MAX_PRICE = 99_999_999.99;

export const SERVICE_NAME_DOC = {
  minLength: CATALOG_NAME_MIN_LENGTH,
  maxLength: SERVICE_NAME_MAX_LENGTH,
  description:
    `${CATALOG_NAME_DESCRIPTION} Único: maiúsculas e acentos não diferenciam ` +
    '("Corte Masculino" e "corte masculíno" são o mesmo nome).',
};

export const IsCategoryId = () =>
  IsUUID('all', { message: 'A categoria deve ser um ID (UUID) válido' });
export const IsSpecialtyId = () =>
  IsUUID('all', { message: 'A especialidade deve ser um ID (UUID) válido' });

export function IsDurationMinutes(): PropertyDecorator {
  return (target, key) => {
    IsInt({ message: 'A duração deve ser um número inteiro de minutos' })(target, key);
    Min(SERVICE_MIN_DURATION, {
      message: `A duração deve ser de pelo menos ${SERVICE_MIN_DURATION} minuto`,
    })(target, key);
    Max(SERVICE_MAX_DURATION, {
      message: `A duração deve ser de no máximo ${SERVICE_MAX_DURATION} minutos`,
    })(target, key);
  };
}

export function IsPrice(): PropertyDecorator {
  return (target, key) => {
    IsNumber(
      { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
      { message: 'O preço deve ser um número com até 2 casas decimais' },
    )(target, key);
    Min(0, { message: 'O preço não pode ser negativo' })(target, key);
    Max(SERVICE_MAX_PRICE, { message: 'O preço deve ser no máximo 99999999.99' })(target, key);
  };
}

export class CreateServiceDto {
  @ApiProperty({ example: 'Coloração completa', ...SERVICE_NAME_DOC })
  @IsCatalogName(SERVICE_NAME_MAX_LENGTH)
  name: string;

  @ApiProperty({
    example: '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63',
    format: 'uuid',
    description: 'ID da categoria do serviço',
  })
  @IsCategoryId()
  categoryId: string;

  @ApiProperty({
    example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f',
    format: 'uuid',
    description: 'ID da especialidade exigida para fazer o serviço',
  })
  @IsSpecialtyId()
  specialtyId: string;

  @ApiProperty({
    example: 120,
    minimum: SERVICE_MIN_DURATION,
    maximum: SERVICE_MAX_DURATION,
    description: 'Duração em minutos',
  })
  @IsDurationMinutes()
  durationMinutes: number;

  @ApiProperty({
    example: 250,
    minimum: 0,
    maximum: SERVICE_MAX_PRICE,
    description: 'Preço em reais, com até 2 casas decimais',
  })
  @IsPrice()
  price: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean({ message: 'O status deve ser true ou false' })
  active?: boolean;
}
