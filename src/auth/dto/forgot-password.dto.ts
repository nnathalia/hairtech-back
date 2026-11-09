import { ApiProperty } from '@nestjs/swagger';
import { IsValidEmail } from '../../common/validators/is-valid-email.decorator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'ana@hairtech.com' })
  @IsValidEmail()
  email: string;
}
