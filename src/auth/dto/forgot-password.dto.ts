import { ApiProperty } from '@nestjs/swagger';
import { IsValidEmail } from '../../common/validators/is-valid-email.decorator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'ana.souza@exemplo.com' })
  @IsValidEmail()
  email: string;
}
