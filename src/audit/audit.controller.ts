import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuditService } from './audit.service';
import { AuditLogListResponseDto, ListAuditLogsQueryDto } from './dto/audit-log.dto';

/** The audit trail is read-only and only for ADMIN. */
@ApiTags('Auditoria')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@ApiForbiddenResponse({ description: 'Apenas administradores' })
@Roles('ADMIN')
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar auditoria',
    description:
      'Lista quem fez o quê e quando, das ações mais novas para as mais antigas, com paginação ' +
      'e filtros. Apenas administradores. Os registros não podem ser editados nem excluídos.',
  })
  @ApiOkResponse({ type: AuditLogListResponseDto })
  @ApiBadRequestResponse({ description: 'Filtros ou paginação inválidos' })
  findAll(@Query() query: ListAuditLogsQueryDto): Promise<AuditLogListResponseDto> {
    return this.auditService.findAll(query);
  }
}
