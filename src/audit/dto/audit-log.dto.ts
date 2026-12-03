import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../common/dto/pagination.dto';
import { trimString } from '../../common/transforms';
import { userRoleEnum } from '../../db/schema';
import type { UserRole } from '../../db/schema';
import { IsCalendarDate } from '../../common/validators/date-time';

export class ListAuditLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Só as ações deste usuário' })
  @IsOptional()
  @IsUUID('all', { message: 'O usuário deve ser um ID (UUID) válido' })
  userId?: string;

  @ApiPropertyOptional({
    enum: userRoleEnum.enumValues,
    example: 'RECEPTIONIST',
    description: 'Só as ações de usuários com este perfil no momento da ação',
  })
  @IsOptional()
  @IsIn(userRoleEnum.enumValues, { message: 'Perfil inválido' })
  role?: UserRole;

  @ApiPropertyOptional({ example: 'Clientes', description: 'Só deste módulo (nome exato)' })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'O módulo deve ser um texto' })
  @MaxLength(40, { message: 'O módulo deve ter no máximo 40 caracteres' })
  module?: string;

  @ApiPropertyOptional({ example: 'Excluir', description: 'Só desta ação (nome exato)' })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'A ação deve ser um texto' })
  @MaxLength(40, { message: 'A ação deve ter no máximo 40 caracteres' })
  action?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só as ações sobre este registro (ex.: o histórico de um cliente)',
  })
  @IsOptional()
  @IsUUID('all', { message: 'O registro deve ser um ID (UUID) válido' })
  targetId?: string;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description: 'A partir deste dia (inclusive), no fuso do salão',
  })
  @IsOptional()
  @IsCalendarDate('Data inválida. Use o formato AAAA-MM-DD')
  dateFrom?: string;

  @ApiPropertyOptional({
    example: '2026-11-30',
    description: 'Até este dia (inclusive), no fuso do salão',
  })
  @IsOptional()
  @IsCalendarDate('Data inválida. Use o formato AAAA-MM-DD')
  dateTo?: string;
}

class AuditUserDto {
  @ApiProperty({
    example: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f',
    nullable: true,
    type: String,
    description:
      'null se o usuário foi excluído ou não existia (ex.: login com e-mail não cadastrado)',
  })
  id: string | null;

  @ApiProperty({
    example: 'Administrador',
    nullable: true,
    type: String,
    description: 'Nome no momento da ação',
  })
  name: string | null;

  @ApiProperty({
    example: 'admin@exemplo.com',
    nullable: true,
    type: String,
    description: 'E-mail no momento da ação',
  })
  email: string | null;

  @ApiProperty({
    enum: userRoleEnum.enumValues,
    example: 'ADMIN',
    nullable: true,
    description: 'Perfil no momento da ação; null quando não há usuário',
  })
  role: UserRole | null;
}

class AuditTargetDto {
  @ApiProperty({
    example: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74',
    nullable: true,
    type: String,
    description:
      'ID do registro (cliente, usuário, agendamento...; o módulo diz qual). Pode já ter sido ' +
      'excluído. null quando o registro não tem ID (ex.: turno padrão)',
  })
  id: string | null;

  @ApiProperty({
    example: 'Mariana Costa',
    nullable: true,
    type: String,
    description: 'Nome no momento da ação; null quando não se sabe (ex.: exclusões)',
  })
  name: string | null;
}

export class AuditLogResponseDto {
  @ApiProperty({ example: '0a8c6e4b-2d1f-4e3a-9b5c-7d9f1a3c5e7b' })
  id: string;

  @ApiProperty({ type: AuditUserDto })
  user: AuditUserDto;

  @ApiProperty({ example: 'Clientes' })
  module: string;

  @ApiProperty({ example: 'Editar' })
  action: string;

  @ApiProperty({
    type: AuditTargetDto,
    nullable: true,
    description: 'Registro afetado; null quando a ação não é sobre um registro (ex.: login)',
  })
  target: AuditTargetDto | null;

  @ApiProperty({
    example: 'Alterou telefone e observações de "Mariana Costa".',
    description:
      'Frases prontas para exibir; citam o registro pelo nome, entre aspas, sem o ID (que vem em target)',
  })
  description: string;

  @ApiProperty({ example: '2026-11-14T15:42:10.123Z', description: 'Data e hora (ISO 8601, UTC)' })
  createdAt: Date;
}

export class AuditLogListResponseDto {
  @ApiProperty({ type: [AuditLogResponseDto] })
  data: AuditLogResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
