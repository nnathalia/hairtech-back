import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { IsBirthDate } from '../../common/validators/is-birth-date.decorator';
import {
  IsPersonName,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from '../../common/validators/is-person-name.decorator';
import { trimString } from '../../common/transforms';
import { IsPhoneBR } from '../../common/validators/is-phone-br.decorator';
import { NAME_DESCRIPTION } from '../../user/dto/create-user.dto';
import { NOTES_MAX_LENGTH, PHONE_DESCRIPTION } from './create-customer.dto';

/**
 * Every field is optional, but at least one must be sent (checked in CustomerService.update).
 * birthDate and notes accept null to clear the value.
 */
export class UpdateCustomerDto {
  @ApiPropertyOptional({
    example: 'Mariana Costa Silva',
    minLength: NAME_MIN_LENGTH,
    maxLength: NAME_MAX_LENGTH,
    description: NAME_DESCRIPTION,
  })
  @IsOptional()
  @IsPersonName()
  name?: string;

  @ApiPropertyOptional({ example: '(11) 91234-5678', description: PHONE_DESCRIPTION })
  @IsOptional()
  @IsPhoneBR()
  phone?: string;

  @ApiPropertyOptional({
    example: '1990-05-17',
    nullable: true,
    type: String,
    description: 'Formato AAAA-MM-DD, entre 1900 e hoje. Envie null para apagar.',
  })
  @IsOptional()
  @IsBirthDate()
  birthDate?: string | null;

  @ApiPropertyOptional({
    example: 'Prefere atendimento pela manhã.',
    maxLength: NOTES_MAX_LENGTH,
    nullable: true,
    type: String,
    description: 'Envie null para apagar.',
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'As observações devem ser um texto' })
  @MaxLength(NOTES_MAX_LENGTH, {
    message: `As observações devem ter no máximo ${NOTES_MAX_LENGTH} caracteres`,
  })
  notes?: string | null;
}
