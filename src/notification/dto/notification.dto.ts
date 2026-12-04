import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PaginationMetaDto, PaginationQueryDto } from '../../common/dto/pagination.dto';
import { queryBoolean } from '../../common/transforms';
import { notificationTypeEnum } from '../../db/schema';
import type { Notification, NotificationType } from '../../db/schema';

export class ListNotificationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    example: false,
    description: 'false: só as não lidas. true: só as lidas. Sem o filtro: todas.',
  })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean({ message: 'O filtro read deve ser true ou false' })
  read?: boolean;

  @ApiPropertyOptional({ enum: notificationTypeEnum.enumValues, description: 'Só deste tipo' })
  @IsOptional()
  @IsIn(notificationTypeEnum.enumValues, { message: 'Tipo inválido' })
  type?: NotificationType;
}

export class NotificationResponseDto {
  @ApiProperty({ example: '6e2c8a4f-1b3d-4f5a-9c7e-2d4f6a8b0c1e' })
  id: string;

  @ApiProperty({
    enum: notificationTypeEnum.enumValues,
    example: 'INFO',
    description: 'Como o front-end mostra a notificação (cor e ícone)',
  })
  type: NotificationType;

  @ApiProperty({ example: 'Novo agendamento' })
  title: string;

  @ApiProperty({ example: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00.' })
  message: string;

  @ApiProperty({ example: false })
  read: boolean;

  @ApiProperty({ example: '2026-11-14T15:42:10.123Z', description: 'Data e hora (ISO 8601, UTC)' })
  createdAt: Date;
}

export class NotificationListResponseDto {
  @ApiProperty({ type: [NotificationResponseDto] })
  data: NotificationResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class UnreadCountResponseDto {
  @ApiProperty({ example: 3, description: 'Notificações não lidas do usuário logado' })
  count: number;
}

export class ReadAllResponseDto {
  @ApiProperty({ example: 3, description: 'Quantas notificações foram marcadas como lidas' })
  updated: number;
}

export function toNotificationResponse(notification: Notification): NotificationResponseDto {
  const { id, type, title, message, read, createdAt } = notification;
  return { id, type, title, message, read, createdAt };
}
