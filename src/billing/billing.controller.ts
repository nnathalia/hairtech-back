import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { SessionUser } from '../auth/types/jwt-payload';
import { renderBillingReport } from './billing-report.pdf';
import { BillingService } from './billing.service';
import { BillingQueryDto } from './dto/billing-query.dto';
import { BillingResponseDto } from './dto/billing-response.dto';

/** Billing is only for ADMIN (RN18). */
@ApiTags('Faturamento')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@ApiForbiddenResponse({ description: 'Apenas administradores' })
@ApiBadRequestResponse({
  description:
    'Datas ausentes ou inválidas, data inicial depois da final, ou período acima de 366 dias',
})
@Roles('ADMIN')
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get()
  @ApiOperation({
    summary: 'Consultar faturamento',
    description:
      'Faturamento do período sobre os atendimentos concluídos (RN17): total, quantidade, ' +
      'ticket médio, cancelamentos, comparação com o período anterior, faturamento por semana ' +
      'e por serviço, profissional e categoria. Apenas administradores.',
  })
  @ApiOkResponse({ type: BillingResponseDto })
  summary(@Query() query: BillingQueryDto): Promise<BillingResponseDto> {
    return this.billingService.summary(query);
  }

  @Get('report')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Gerar relatório de faturamento (PDF)',
    description:
      'Gera o relatório em PDF com exatamente os valores da consulta do mesmo período, mais o ' +
      'período, a data de emissão e o responsável (RN45). A emissão fica registrada na ' +
      'auditoria. Apenas administradores.',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'O arquivo PDF', schema: { type: 'string', format: 'binary' } })
  async report(
    @Query() query: BillingQueryDto,
    @CurrentUser() user: SessionUser,
  ): Promise<StreamableFile> {
    const report = await this.billingService.report(query, user);
    const pdf = await renderBillingReport(report);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="faturamento-${query.dateFrom}-a-${query.dateTo}.pdf"`,
      length: pdf.length,
    });
  }
}
