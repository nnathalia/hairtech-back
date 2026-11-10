import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { IsBirthDate } from '../../common/validators/is-birth-date.decorator';
import {
  IsPersonName,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
} from '../../common/validators/is-person-name.decorator';
import { IsPhoneBR } from '../../common/validators/is-phone-br.decorator';
import { NAME_DESCRIPTION } from '../../user/dto/create-user.dto';

export const NOTES_MAX_LENGTH = 1000;

export const PHONE_DESCRIPTION =
  'Telefone com DDD. Aceita formatos como "(11) 98765-4321" ou "+55 11 98765-4321" e é ' +
  'gravado só com os dígitos ("11987654321"). Não pode estar em uso por outro cliente.';

export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCustomerDto {
  @ApiProperty({
    example: 'Mariana Costa',
    minLength: NAME_MIN_LENGTH,
    maxLength: NAME_MAX_LENGTH,
    description: NAME_DESCRIPTION,
  })
  @IsPersonName()
  name: string;

  @ApiProperty({ example: '(11) 98765-4321', description: PHONE_DESCRIPTION })
  @IsPhoneBR()
  phone: string;

  @ApiPropertyOptional({
    example: '1990-05-17',
    nullable: true,
    type: String,
    description: 'Formato AAAA-MM-DD, entre 1900 e hoje.',
  })
  @IsOptional()
  @IsBirthDate()
  birthDate?: string | null;

  @ApiPropertyOptional({
    example: 'Prefere atendimento pela manhã. Alergia a amônia.',
    maxLength: NOTES_MAX_LENGTH,
    nullable: true,
    type: String,
  })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'As observações devem ser um texto' })
  @MaxLength(NOTES_MAX_LENGTH, {
    message: `As observações devem ter no máximo ${NOTES_MAX_LENGTH} caracteres`,
  })
  notes?: string | null;
}
