import { ApiProperty } from '@nestjs/swagger';

export class ProfessionalSpecialtyDto {
  @ApiProperty({ example: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f' })
  id: string;

  @ApiProperty({ example: 'Colorista' })
  name: string;
}

/** The professional profile returned inside a user with role PROFESSIONAL. */
export class ProfessionalResponseDto {
  @ApiProperty({
    example: 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a',
    description: 'ID do profissional (diferente do ID do usuário)',
  })
  id: string;

  @ApiProperty({
    type: [ProfessionalSpecialtyDto],
    description: 'Especialidades, em ordem alfabética',
  })
  specialties: ProfessionalSpecialtyDto[];

  @ApiProperty({
    type: [Number],
    example: [1, 2, 3, 4, 5, 6],
    description: 'Dias de atendimento, em ordem: 0 = domingo, 1 = segunda ... 6 = sábado',
  })
  workDays: number[];
}
