import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, ValidateNested } from 'class-validator';
import { UpdateProfessionalDto } from '../../professional/dto/professional-input.dto';
import {
  IsValidPassword,
  PASSWORD_DESCRIPTION,
} from '../../auth/password/is-valid-password.decorator';
import { PASSWORD_MIN_LENGTH } from '../../auth/password/password-policy';
import {
  IsPersonName,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from '../../common/validators/is-person-name.decorator';
import { EMAIL_MAX_LENGTH, IsValidEmail } from '../../common/validators/is-valid-email.decorator';
import { NAME_DESCRIPTION } from './create-user.dto';

/** Every field is optional, but at least one must be sent (checked in UserService.update). */
export class UpdateUserDto {
  @ApiPropertyOptional({
    example: 'Ana Souza Lima',
    minLength: NAME_MIN_LENGTH,
    maxLength: NAME_MAX_LENGTH,
    description: NAME_DESCRIPTION,
  })
  @IsOptional()
  @IsPersonName()
  name?: string;

  @ApiPropertyOptional({ example: 'ana.lima@exemplo.com', maxLength: EMAIL_MAX_LENGTH })
  @IsOptional()
  @IsValidEmail()
  email?: string;

  @ApiPropertyOptional({
    example: 'Tesoura#2027',
    minLength: PASSWORD_MIN_LENGTH,
    description: `${PASSWORD_DESCRIPTION} Invalida os tokens pendentes de primeiro acesso e de recuperação de senha.`,
  })
  @IsOptional()
  @IsValidPassword()
  password?: string;

  @ApiPropertyOptional({
    example: false,
    description:
      'false inativa o usuário: bloqueia o acesso na hora e invalida os tokens pendentes. ' +
      'true reativa.',
  })
  @IsOptional()
  @IsBoolean({ message: 'Status inválido' })
  active?: boolean;

  @ApiPropertyOptional({
    type: UpdateProfessionalDto,
    description:
      'Só para usuários com perfil PROFESSIONAL. Cada lista enviada substitui a atual ' +
      '(envie pelo menos uma).',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateProfessionalDto)
  professional?: UpdateProfessionalDto;
}
