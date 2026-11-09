import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { IsValidEmail } from '../../common/validators/is-valid-email.decorator';

export class LoginDto {
  @ApiProperty({ example: 'admin@hairtech.com' })
  @IsValidEmail()
  email: string;

  @ApiProperty({ example: 'Cabelo@2026' })
  @IsString({ message: 'A senha deve ser um texto' })
  @IsNotEmpty({ message: 'A senha é obrigatória' })
  password: string;
}
