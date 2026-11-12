import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { trimString } from '../../common/transforms';
import { IsCategoryId, IsSpecialtyId } from './create-service.dto';

// Query strings arrive as text: "true"/"false" become booleans, anything else fails validation
const toBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

export class ListServicesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    example: 'color',
    description:
      'Busca por parte do nome, ignorando maiúsculas e acentos ("coloracao" encontra "Coloração").',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'A busca deve ser um texto' })
  @MaxLength(120, { message: 'A busca deve ter no máximo 120 caracteres' })
  search?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Só os serviços desta categoria' })
  @IsOptional()
  @IsCategoryId()
  categoryId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Só os serviços desta especialidade' })
  @IsOptional()
  @IsSpecialtyId()
  specialtyId?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'true: só os ativos. false: só os inativos. Sem o filtro: todos.',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: 'O filtro active deve ser true ou false' })
  active?: boolean;
}
