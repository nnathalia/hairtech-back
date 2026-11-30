import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsValidPassword, PASSWORD_DESCRIPTION } from '../password/is-valid-password.decorator';
import { PASSWORD_MIN_LENGTH } from '../password/password-policy';

/** RN32: the logged-in user changes their own password, confirming the current one. */
export class ChangePasswordDto {
  @ApiProperty({ example: 'Cabelo2026', description: 'Senha atual do usuário logado' })
  @IsString({ message: 'A senha atual deve ser um texto' })
  @IsNotEmpty({ message: 'A senha atual é obrigatória' })
  currentPassword: string;

  @ApiProperty({
    example: 'Tesoura2027',
    minLength: PASSWORD_MIN_LENGTH,
    description: `${PASSWORD_DESCRIPTION} Precisa ser diferente da senha atual.`,
  })
  @IsValidPassword()
  newPassword: string;
}
