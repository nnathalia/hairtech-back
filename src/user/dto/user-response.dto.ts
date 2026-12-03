import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { userRoleEnum } from '../../db/schema';
import type { User, UserRole } from '../../db/schema';
import { ProfessionalResponseDto } from '../../professional/dto/professional-response.dto';

export class UserResponseDto {
  @ApiProperty({ example: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
  id: string;

  @ApiProperty({ example: 'Ana Souza' })
  name: string;

  @ApiProperty({ example: 'ana.souza@exemplo.com' })
  email: string;

  @ApiProperty({ enum: userRoleEnum.enumValues, example: 'RECEPTIONIST' })
  role: UserRole;

  @ApiProperty({ example: true })
  active: boolean;

  @ApiProperty({
    example: false,
    description:
      'true enquanto o usuário não definiu a própria senha (primeiro acesso pendente). Só nesse ' +
      'caso é possível reenviar o link de primeiro acesso (POST /users/:id/first-access-link).',
  })
  firstAccessPending: boolean;

  @ApiProperty({
    type: ProfessionalResponseDto,
    nullable: true,
    // The example user is a receptionist (role example above), so the example here is null
    example: null,
    description:
      'Especialidades, dias de atendimento e jornada de trabalho. null para quem não é PROFESSIONAL ' +
      '(formato completo em ProfessionalResponseDto).',
  })
  professional: ProfessionalResponseDto | null;
}

/** GET /users: one page of users and the pagination. */
export class UserListResponseDto {
  @ApiProperty({ type: [UserResponseDto] })
  data: UserResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class CreateUserResponseDto {
  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;

  @ApiPropertyOptional({ description: 'Retornado apenas em desenvolvimento' })
  firstAccessToken?: string;
}

/**
 * Strips sensitive fields (password_hash) before returning the user. For a PROFESSIONAL, pass
 * their profile (UserService.toResponse loads it).
 */
export function toUserResponse(
  u: User,
  professional: ProfessionalResponseDto | null = null,
): UserResponseDto {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    // Derived: password_set_at stays null until the user sets their own password
    firstAccessPending: u.passwordSetAt === null,
    professional: u.role === 'PROFESSIONAL' ? professional : null,
  };
}
