import { Controller, Delete, Get, HttpCode, HttpStatus, Patch, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { UuidParam } from '../common/decorators/uuid-param.decorator';
import {
  ListNotificationsQueryDto,
  NotificationListResponseDto,
  NotificationResponseDto,
  ReadAllResponseDto,
  UnreadCountResponseDto,
} from './dto/notification.dto';
import { NotificationService } from './notification.service';

/**
 * Notifications of the logged-in user (any role). Each user only sees and changes their own;
 * other users' notifications answer 404. They are created by the system, not by these routes.
 */
@ApiTags('Notificações')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar notificações',
    description:
      'Lista as notificações do usuário logado, das mais novas para as mais antigas, com ' +
      'paginação e filtros de lidas e de tipo.',
  })
  @ApiOkResponse({ type: NotificationListResponseDto })
  @ApiBadRequestResponse({ description: 'Filtros ou paginação inválidos' })
  findAll(
    @Query() query: ListNotificationsQueryDto,
    @CurrentUser() user: SessionUser,
  ): Promise<NotificationListResponseDto> {
    return this.notificationService.findAll(user.sub, query);
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Contar não lidas',
    description: 'Quantas notificações o usuário logado ainda não leu (para o sino do front-end).',
  })
  @ApiOkResponse({ type: UnreadCountResponseDto })
  async unreadCount(@CurrentUser() user: SessionUser): Promise<UnreadCountResponseDto> {
    return { count: await this.notificationService.unreadCount(user.sub) };
  }

  @Patch('read-all')
  @ApiOperation({
    summary: 'Marcar todas como lidas',
    description: 'Marca como lidas todas as notificações não lidas do usuário logado.',
  })
  @ApiOkResponse({ type: ReadAllResponseDto })
  async markAllRead(@CurrentUser() user: SessionUser): Promise<ReadAllResponseDto> {
    return { updated: await this.notificationService.markAllRead(user.sub) };
  }

  @Patch(':id/read')
  @ApiOperation({
    summary: 'Marcar como lida',
    description: 'Marca uma notificação do usuário logado como lida. Marcar de novo não dá erro.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: NotificationResponseDto })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Notificação não encontrada' })
  markRead(
    @UuidParam() id: string,
    @CurrentUser() user: SessionUser,
  ): Promise<NotificationResponseDto> {
    return this.notificationService.markRead(id, user.sub);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir notificação',
    description: 'Exclui uma notificação do usuário logado.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Notificação excluída' })
  @ApiBadRequestResponse({ description: 'ID inválido' })
  @ApiNotFoundResponse({ description: 'Notificação não encontrada' })
  remove(@UuidParam() id: string, @CurrentUser() user: SessionUser): Promise<void> {
    return this.notificationService.remove(id, user.sub);
  }
}
