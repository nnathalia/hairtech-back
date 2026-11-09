import { ApiProperty } from '@nestjs/swagger';

export class DatabaseHealthDto {
  @ApiProperty({ enum: ['up', 'down'], example: 'up' })
  status: 'up' | 'down';

  @ApiProperty({ example: 3, description: 'Tempo de resposta do banco em ms' })
  latencyMs: number;
}

export class HealthResponseDto {
  @ApiProperty({ enum: ['ok', 'error'], example: 'ok' })
  status: 'ok' | 'error';

  @ApiProperty({ example: 123.45, description: 'Tempo em segundos desde que a API subiu' })
  uptime: number;

  @ApiProperty({ example: '2026-11-08T23:35:00.000Z' })
  timestamp: string;

  @ApiProperty({ type: DatabaseHealthDto })
  database: DatabaseHealthDto;
}
