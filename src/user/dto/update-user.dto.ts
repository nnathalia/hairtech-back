import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, ValidateNested } from 'class-validator';
import { UpdateProfessionalDto } from '../../professional/dto/professional-input.dto';
import {
  IsPersonName,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from '../../common/validators/is-person-name.decorator';
import { EMAIL_MAX_LENGTH, IsValidEmail } from '../../common/validators/is-valid-email.decorator';
import { userRoleEnum } from '../../db/schema';
import type { UserRole } from '../../db/schema';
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

  // RN31: the admin changes the access profile. The rules (own account, appointments,
  // professional data) are checked in UserService.update.
  @ApiPropertyOptional({
    enum: userRoleEnum.enumValues,
    example: 'PROFESSIONAL',
    description:
      'Novo perfil de acesso (RN31). O administrador não pode alterar o próprio perfil. Para ' +
      'PROFESSIONAL, quem nunca foi profissional precisa enviar professional com specialtyIds ' +
      'e workDays; quem já foi volta com o perfil profissional anterior (e pode enviar ' +
      'professional para alterá-lo). Um PROFESSIONAL com agendamentos futuros (Agendado, ' +
      'Confirmado ou Em andamento) não pode mudar de perfil. A troca encerra as sessões ' +
      'abertas do usuário.',
  })
  @IsOptional()
  @IsIn(userRoleEnum.enumValues, { message: 'Perfil inválido' })
  role?: UserRole;

  @ApiPropertyOptional({
    type: UpdateProfessionalDto,
    description:
      'Só quando o perfil final é PROFESSIONAL (o atual, ou o enviado em role). Cada lista ' +
      'enviada substitui a atual (envie pelo menos uma). Ao mudar o perfil para PROFESSIONAL ' +
      'sem perfil profissional anterior, specialtyIds e workDays são obrigatórios.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateProfessionalDto)
  professional?: UpdateProfessionalDto;
}
