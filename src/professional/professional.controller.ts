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
import { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import { ProfessionalListItemDto } from './dto/professional-response.dto';
import { ProfessionalService } from './professional.service';

/**
 * The professionals the team books appointments with (CSU10). The receptionist needs it: besides
 * this route, the professional.id used by POST /appointments only shows up in GET /users, which
 * is admin only.
 */
@ApiTags('Profissionais')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@ApiForbiddenResponse({ description: 'Apenas administradores e recepcionistas' })
@Roles('ADMIN', 'RECEPTIONIST')
@Controller('professionals')
export class ProfessionalController {
  constructor(private readonly professionalService: ProfessionalService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar profissionais',
    description:
      'Lista os profissionais ativos em ordem alfabética, com especialidades e jornada. Com ' +
      'serviceId, traz só os que têm a especialidade exigida pelo serviço, para escolher o ' +
      'profissional de um agendamento. Use o id retornado como professionalId. Apenas ' +
      'administradores e recepcionistas.',
  })
  @ApiOkResponse({ type: [ProfessionalListItemDto] })
  @ApiBadRequestResponse({
    description: 'Parâmetros inválidos ou serviço informado inexistente',
  })
  findAll(@Query() query: ListProfessionalsQueryDto): Promise<ProfessionalListItemDto[]> {
    return this.professionalService.list(query);
  }
}
