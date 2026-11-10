import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { EMAIL_MAX_LENGTH, IsValidEmail } from '../../common/validators/is-valid-email.decorator';
import { userRoleEnum } from '../../db/schema';
import type { UserRole } from '../../db/schema';

export class CreateUserDto {
  @ApiProperty({
    example: 'Ana Souza',
    minLength: 2,
    maxLength: 120,
    description: 'Apenas letras (com ou sem acento), espaços, hífen, apóstrofo e ponto.',
  })
  // Normalizes accents (NFC) and collapses repeated spaces: "  Ana   Souza " -> "Ana Souza"
  @Transform(({ value }) =>
    typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : value,
  )
  @IsString({ message: 'O nome deve ser um texto' })
  @IsNotEmpty({ message: 'O nome é obrigatório' })
  @MinLength(2, { message: 'O nome deve ter pelo menos 2 caracteres' })
  @MaxLength(120, { message: 'O nome deve ter no máximo 120 caracteres' })
  // Words made of letters, joined by space, hyphen, apostrophe or period (e.g. "D'Ávila", "J. Silva")
  @Matches(/^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u, {
    message: 'Nome com caracteres inválidos',
  })
  name: string;

  @ApiProperty({ example: 'ana.souza@exemplo.com', maxLength: EMAIL_MAX_LENGTH })
  @IsValidEmail()
  email: string;

  @ApiProperty({ enum: userRoleEnum.enumValues, example: 'RECEPTIONIST' })
  @IsIn(userRoleEnum.enumValues, { message: 'Perfil inválido' })
  role: UserRole;
}
