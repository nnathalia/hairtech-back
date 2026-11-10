import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { userRoleEnum } from '../../db/schema';
import type { User, UserRole } from '../../db/schema';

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
}

export class CreateUserResponseDto {
  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;

  @ApiPropertyOptional({ description: 'Retornado apenas em desenvolvimento' })
  firstAccessToken?: string;
}

/** Strips sensitive fields (password_hash) before returning the user */
export function toUserResponse(u: User): UserResponseDto {
  return { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active };
}
