import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsIn, ValidateIf, ValidateNested } from 'class-validator';
import { CreateProfessionalDto } from '../../professional/dto/professional-input.dto';
import {
  IsPersonName,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from '../../common/validators/is-person-name.decorator';
import { EMAIL_MAX_LENGTH, IsValidEmail } from '../../common/validators/is-valid-email.decorator';
import { userRoleEnum } from '../../db/schema';
import type { UserRole } from '../../db/schema';

export const NAME_DESCRIPTION =
  'Apenas letras (com ou sem acento), espaços, hífen, apóstrofo e ponto.';

export class CreateUserDto {
  @ApiProperty({
    example: 'Ana Souza',
    minLength: NAME_MIN_LENGTH,
    maxLength: NAME_MAX_LENGTH,
    description: NAME_DESCRIPTION,
  })
  @IsPersonName()
  name: string;

  @ApiProperty({ example: 'ana.souza@exemplo.com', maxLength: EMAIL_MAX_LENGTH })
  @IsValidEmail()
  email: string;

  @ApiProperty({ enum: userRoleEnum.enumValues, example: 'RECEPTIONIST' })
  @IsIn(userRoleEnum.enumValues, { message: 'Perfil inválido' })
  role: UserRole;

  // Required for PROFESSIONAL. Sent with any other role, UserService.create answers 400.
  @ApiPropertyOptional({
    type: CreateProfessionalDto,
    description:
      'Obrigatório quando role é PROFESSIONAL: especialidades, dias de atendimento e turno ' +
      'padrão. ' +
      'Não pode ser enviado nos outros perfis.',
  })
  @ValidateIf((dto: CreateUserDto) => dto.role === 'PROFESSIONAL')
  @IsDefined({
    message:
      'O perfil Profissional exige especialidades, dias de atendimento e turno padrão (campo professional)',
  })
  @ValidateNested()
  @Type(() => CreateProfessionalDto)
  professional?: CreateProfessionalDto;
}
