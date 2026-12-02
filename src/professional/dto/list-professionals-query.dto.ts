import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { trimString } from '../../common/transforms';

/** GET /professionals: every filter is optional and they can be combined. */
export class ListProfessionalsQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    example: 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04',
    description:
      'Só os profissionais que podem executar este serviço, isto é, que têm a especialidade ' +
      'exigida por ele (RN06). Use ao montar um agendamento.',
  })
  @IsOptional()
  @IsUUID('all', { message: 'O serviço deve ser um ID (UUID) válido' })
  serviceId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f',
    description: 'Só os profissionais com esta especialidade',
  })
  @IsOptional()
  @IsUUID('all', { message: 'A especialidade deve ser um ID (UUID) válido' })
  specialtyId?: string;

  @ApiPropertyOptional({
    example: 'kenji',
    description:
      'Busca por parte do nome, ignorando maiúsculas e acentos ("joao" encontra "João").',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'A busca deve ser um texto' })
  @MaxLength(120, { message: 'A busca deve ter no máximo 120 caracteres' })
  search?: string;
}
