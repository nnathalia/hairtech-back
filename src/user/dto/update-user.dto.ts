import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, ValidateNested } from 'class-validator';
import { UpdateProfessionalDto } from '../../professional/dto/professional-input.dto';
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

  // No password: the admin never sets nor knows a user's password (RN03). Users set their own
  // through first access, password reset or (soon) the password change route.

  @ApiPropertyOptional({
    example: false,
    description:
      'false inativa o usuário: bloqueia o acesso na hora e invalida os tokens pendentes. ' +
      'Profissionais com agendamentos futuros (Agendado, Confirmado ou Em andamento) não podem ' +
      'ser inativados: a resposta é 409 com a relação desses agendamentos. true reativa.',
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
