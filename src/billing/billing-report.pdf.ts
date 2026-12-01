import PDFDocument from 'pdfkit';
import { isWholeMonth } from './billing-period';
import {
  formatCountChange,
  formatDate,
  formatMoney,
  formatMoneyWhole,
  formatPercent,
  formatPercentChange,
  formatPeriod,
  monthYear,
  shortMonth,
} from './billing-format';
import type { BillingReport } from './dto/billing-response.dto';

/** Brand colors (same as the front-end). */
const C = {
  green: '#2B5747',
  greenDark: '#1F3D34',
  greenSoft: '#E3EEE8',
  gold: '#C9A227',
  goldSoft: '#F6EBC2',
  ink: '#1C1F1D',
  muted: '#7D837E',
  line: '#E4E2DA',
  panel: '#F8F7F3',
  white: '#FFFFFF',
};
const FONT = 'Helvetica';
const BOLD = 'Helvetica-Bold';

const PAGE = { width: 595.28, height: 841.89, margin: 48 };
const CONTENT = PAGE.width - PAGE.margin * 2;
const FOOTER_Y = PAGE.height - 40;
/** Where the content of a page must stop, leaving room for the footer. */
const CONTENT_BOTTOM = FOOTER_Y - 24;

type Doc = PDFKit.PDFDocument;

/**
 * The billing report as a PDF (A4). Draws exactly the figures it receives (the same ones
 * GET /billing returns for the period, RN45): nothing is recomputed here.
 */
export function renderBillingReport(report: BillingReport): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: PAGE.margin,
    bufferPages: true,
    info: {
      Title: `Relatório de Faturamento — ${formatPeriod(report.period)}`,
      Author: report.issuedBy.name,
      Creator: 'HairTech',
    },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  let y = header(doc, PAGE.margin);
  y = titleAndMeta(doc, report, y + 22);
  y = cards(doc, report, y + 20);
  y = weeklyChart(doc, report, y + 24);
  serviceTable(doc, report, y + 24);
  footers(doc, report);

  doc.end();
  return done;
}

function header(doc: Doc, y: number): number {
  brandIcon(doc, PAGE.margin, y, 30);
  doc
    .font(BOLD)
    .fontSize(13)
    .fillColor(C.ink)
    .text('HairTech', PAGE.margin + 40, y + 3, { lineBreak: false });
  doc
    .font(BOLD)
    .fontSize(6.5)
    .fillColor(C.green)
    .text('VERSÃO 1.0', PAGE.margin + 40, y + 19, {
      characterSpacing: 0.6,
      lineBreak: false,
    });
  const right = (text: string, top: number, size: number, color: string, spacing = 0) =>
    doc.font(FONT).fontSize(size).fillColor(color).text(text, PAGE.margin, top, {
      width: CONTENT,
      align: 'right',
      characterSpacing: spacing,
      lineBreak: false,
    });
  right('DOCUMENTO FINANCEIRO', y + 4, 6.5, C.muted, 0.8);
  right('Confidencial · uso interno', y + 16, 7.5, C.muted);
  const lineY = y + 44;
  doc
    .moveTo(PAGE.margin, lineY)
    .lineTo(PAGE.margin + CONTENT, lineY)
    .lineWidth(1.2)
    .stroke(C.greenDark);
  return lineY;
}

/** The HairTech symbol (docs/assets/icon.svg): scissors on a rounded square. */
function brandIcon(doc: Doc, x: number, y: number, size: number): void {
  doc.roundedRect(x, y, size, size, size * 0.2).fill(C.gold);
  // icon.svg draws on a 182-unit square starting at (301, 92)
  const s = size / 182;
  const px = (v: number) => x + (v - 301) * s;
  const py = (v: number) => y + (v - 92) * s;
  doc
    .save()
    .lineWidth(14 * s)
    .lineCap('round')
    .strokeColor(C.greenDark);
  doc.circle(px(350), py(128), 21 * s).stroke();
  doc.circle(px(350), py(222), 21 * s).stroke();
  doc.moveTo(px(365), py(207)).lineTo(px(462), py(112)).stroke();
  doc.moveTo(px(365), py(143)).lineTo(px(398), py(173)).stroke();
  doc.moveTo(px(424), py(197)).lineTo(px(462), py(236)).stroke();
  doc.restore();
}

function titleAndMeta(doc: Doc, report: BillingReport, y: number): number {
  doc.font(BOLD).fontSize(22).fillColor(C.ink).text('Relatório de Faturamento', PAGE.margin, y, {
    lineBreak: false,
  });
  const top = y + 36;
  const columns: [string, string][] = [
    ['PERÍODO DE APURAÇÃO', formatPeriod(report.period)],
    ['BASE DE CÁLCULO', 'Atendimentos concluídos'],
    ['EMITIDO EM', formatDate(report.issuedAt.date)],
    ['RESPONSÁVEL', report.issuedBy.name],
  ];
  const widths = [150, 125, 85, CONTENT - 360];
  let x = PAGE.margin;
  columns.forEach(([label, value], i) => {
    doc
      .font(FONT)
      .fontSize(6.5)
      .fillColor(C.muted)
      .text(label, x, top, {
        width: widths[i] - 8,
        characterSpacing: 0.6,
        lineBreak: false,
      });
    doc
      .font(FONT)
      .fontSize(9)
      .fillColor(C.ink)
      .text(value, x, top + 12, {
        width: widths[i] - 8,
        ellipsis: true,
        lineBreak: false,
      });
    x += widths[i];
  });
  return top + 24;
}

function cards(doc: Doc, report: BillingReport, y: number): number {
  const { summary, comparison } = report;
  const vs = isWholeMonth(report.period)
    ? `vs. ${shortMonth(comparison.period.dateFrom)}`
    : 'vs. período anterior';
  const change = (value: string | null) =>
    value === null ? 'sem base de comparação' : `${value} ${vs}`;

  const items = [
    {
      label: 'FATURAMENTO TOTAL',
      value: formatMoney(summary.total),
      note: change(formatPercentChange(comparison.totalChange)),
      dark: true,
    },
    {
      label: 'CONCLUÍDOS',
      value: String(summary.completed),
      note: `${formatCountChange(comparison.completedChange)} ${vs}`,
      dark: false,
    },
    {
      label: 'TICKET MÉDIO',
      value: formatMoney(summary.averageTicket),
      note: change(formatPercentChange(comparison.averageTicketChange)),
      dark: false,
    },
    {
      label: 'CANCELAMENTOS',
      value: formatPercent(summary.cancellationRate),
      note: `${summary.canceled} no período`,
      dark: false,
    },
  ];

  const gap = 9;
  const width = (CONTENT - gap * 3) / 4;
  const height = 84;
  items.forEach((item, i) => {
    const x = PAGE.margin + i * (width + gap);
    doc
      .roundedRect(x, y, width, height, 8)
      .fillAndStroke(item.dark ? C.green : C.panel, item.dark ? C.green : C.line);
    // Icon tile
    doc.roundedRect(x + 12, y + 12, 18, 18, 4).fill(item.dark ? '#4A7262' : C.greenSoft);
    cardIcon(doc, i, x + 12, y + 12, item.dark ? C.goldSoft : C.green);
    const text = item.dark ? C.white : C.ink;
    const soft = item.dark ? '#CFE0D7' : C.muted;
    doc
      .font(FONT)
      .fontSize(6.5)
      .fillColor(soft)
      .text(item.label, x + 12, y + 40, {
        width: width - 24,
        characterSpacing: 0.5,
        lineBreak: false,
      });
    doc
      .font(BOLD)
      .fontSize(14)
      .fillColor(text)
      .text(item.value, x + 12, y + 51, {
        width: width - 24,
        lineBreak: false,
      });
    doc
      .font(FONT)
      .fontSize(6.5)
      .fillColor(soft)
      .text(item.note, x + 12, y + 69, {
        width: width - 24,
        ellipsis: true,
        lineBreak: false,
      });
  });
  return y + height;
}

/** Line icons of the cards, drawn in an 18 × 18 tile: wallet, double check, "$" and "ban". */
function cardIcon(doc: Doc, index: number, x: number, y: number, color: string): void {
  doc.save().lineWidth(1.1).lineCap('round').lineJoin('round').strokeColor(color);
  switch (index) {
    case 0: // wallet
      doc.roundedRect(x + 4, y + 5.5, 10, 7.5, 1.5).stroke();
      doc
        .moveTo(x + 11, y + 8.2)
        .lineTo(x + 14, y + 8.2)
        .lineTo(x + 14, y + 10.5)
        .lineTo(x + 11, y + 10.5)
        .closePath()
        .stroke();
      break;
    case 1: // double check
      doc
        .moveTo(x + 3.5, y + 9.5)
        .lineTo(x + 6, y + 12)
        .lineTo(x + 10.5, y + 6.5)
        .stroke();
      doc
        .moveTo(x + 8.5, y + 11)
        .lineTo(x + 9.5, y + 12)
        .lineTo(x + 14.5, y + 6.5)
        .stroke();
      break;
    case 2: // dollar sign
      doc
        .font(BOLD)
        .fontSize(10)
        .fillColor(color)
        .text('$', x, y + 4, {
          width: 18,
          align: 'center',
          lineBreak: false,
        });
      break;
    default: // ban
      doc.circle(x + 9, y + 9, 4.6).stroke();
      doc
        .moveTo(x + 5.8, y + 5.8)
        .lineTo(x + 12.2, y + 12.2)
        .stroke();
  }
  doc.restore();
}

function weeklyChart(doc: Doc, report: BillingReport, y: number): number {
  const { weeks } = report;
  doc
    .font(BOLD)
    .fontSize(11)
    .fillColor(C.ink)
    .text('Faturamento por semana', PAGE.margin, y, { lineBreak: false });
  const subtitle = isWholeMonth(report.period)
    ? `Distribuição do período · ${monthYear(report.period.dateFrom)}`
    : `Distribuição do período · ${formatPeriod(report.period)}`;
  doc
    .font(FONT)
    .fontSize(7.5)
    .fillColor(C.muted)
    .text(subtitle, PAGE.margin, y + 15, { lineBreak: false });

  const best = weeks.find((w) => w.best);
  if (best) {
    const badge = `Melhor: ${best.label}`;
    doc.font(BOLD).fontSize(7.5);
    const w = doc.widthOfString(badge) + 18;
    const bx = PAGE.margin + CONTENT - w;
    doc.roundedRect(bx, y + 1, w, 16, 8).fill(C.goldSoft);
    doc
      .fillColor('#8A6D12')
      .text(badge, bx, y + 5.5, { width: w, align: 'center', lineBreak: false });
  }

  const panelY = y + 32;
  const panelH = 132;
  doc.roundedRect(PAGE.margin, panelY, CONTENT, panelH, 8).fillAndStroke(C.panel, C.line);

  const max = Math.max(0, ...weeks.map((w) => w.total));
  const slot = (CONTENT - 32) / Math.max(weeks.length, 1);
  const barW = Math.min(46, slot * 0.6);
  const baseY = panelY + panelH - 26;
  const maxH = panelH - 58;
  // Many bars leave no room for the value above each one
  const showValues = weeks.length <= 10;

  weeks.forEach((week, i) => {
    const cx = PAGE.margin + 16 + slot * i + slot / 2;
    const h = max > 0 ? Math.max((week.total / max) * maxH, week.total > 0 ? 3 : 0) : 0;
    const color = week.best ? C.gold : C.green;
    if (h > 0) doc.roundedRect(cx - barW / 2, baseY - h, barW, h, Math.min(5, h / 2)).fill(color);
    if (showValues) {
      doc
        .font(BOLD)
        .fontSize(7)
        .fillColor(week.best ? '#8A6D12' : C.greenDark)
        .text(formatMoneyWhole(week.total), cx - slot / 2, baseY - h - 12, {
          width: slot,
          align: 'center',
          lineBreak: false,
        });
    }
    doc
      .font(FONT)
      .fontSize(7)
      .fillColor(C.muted)
      .text(week.label, cx - slot / 2, baseY + 8, {
        width: slot,
        align: 'center',
        lineBreak: false,
      });
  });
  if (max === 0) {
    doc
      .font(FONT)
      .fontSize(8)
      .fillColor(C.muted)
      .text('Nenhum atendimento concluído no período', PAGE.margin, panelY + panelH / 2 - 10, {
        width: CONTENT,
        align: 'center',
        lineBreak: false,
      });
  }
  return panelY + panelH;
}

const COL = { service: 14, count: 250, share: 290, total: CONTENT - 14 };
const ROW_H = 24;

function serviceTable(doc: Doc, report: BillingReport, y: number): void {
  const { byService, summary } = report;
  if (y + 34 + ROW_H * 3 > CONTENT_BOTTOM) {
    doc.addPage();
    y = PAGE.margin;
  }
  doc
    .font(BOLD)
    .fontSize(11)
    .fillColor(C.ink)
    .text('Faturamento por serviço', PAGE.margin, y, { lineBreak: false });
  doc
    .font(FONT)
    .fontSize(7.5)
    .fillColor(C.muted)
    .text('Ordenado por receita · participação relativa ao total do período', PAGE.margin, y + 15, {
      lineBreak: false,
    });

  let rowY = tableHeader(doc, y + 32);
  const maxShare = Math.max(0, ...byService.map((s) => s.share));

  if (!byService.length) {
    tableRow(doc, rowY, () => {
      doc
        .font(FONT)
        .fontSize(8.5)
        .fillColor(C.muted)
        .text('Nenhum atendimento concluído no período', PAGE.margin + COL.service, rowY + 8, {
          lineBreak: false,
        });
    });
    rowY += ROW_H;
  }

  for (const service of byService) {
    if (rowY + ROW_H * 2 > CONTENT_BOTTOM) {
      doc.addPage();
      rowY = tableHeader(doc, PAGE.margin);
    }
    const top = rowY;
    tableRow(doc, top, () => {
      doc
        .font(FONT)
        .fontSize(8.5)
        .fillColor(C.ink)
        .text(service.name, PAGE.margin + COL.service, top + 8, {
          width: COL.count - COL.service - 30,
          ellipsis: true,
          lineBreak: false,
        });
      doc.text(String(service.completed), PAGE.margin + COL.count - 30, top + 8, {
        width: 30,
        align: 'right',
        lineBreak: false,
      });
      const barMax = 92;
      const barW = maxShare > 0 ? Math.max((service.share / maxShare) * barMax, 3) : 3;
      doc.roundedRect(PAGE.margin + COL.share, top + 10, barW, 4, 2).fill(C.green);
      doc
        .font(FONT)
        .fontSize(7.5)
        .fillColor(C.muted)
        .text(formatPercent(service.share), PAGE.margin + COL.share + barW + 6, top + 8.5, {
          lineBreak: false,
        });
      doc
        .font(BOLD)
        .fontSize(8.5)
        .fillColor(C.ink)
        .text(formatMoney(service.total), PAGE.margin, top + 8, {
          width: COL.total,
          align: 'right',
          lineBreak: false,
        });
    });
    rowY += ROW_H;
  }

  // Total of the period
  if (rowY + ROW_H > CONTENT_BOTTOM) {
    doc.addPage();
    rowY = tableHeader(doc, PAGE.margin);
  }
  doc.rect(PAGE.margin, rowY, CONTENT, ROW_H + 2).fill(C.greenSoft);
  doc
    .font(BOLD)
    .fontSize(8.5)
    .fillColor(C.greenDark)
    .text('Total do período', PAGE.margin + COL.service, rowY + 9, { lineBreak: false });
  doc.text(String(summary.completed), PAGE.margin + COL.count - 30, rowY + 9, {
    width: 30,
    align: 'right',
    lineBreak: false,
  });
  doc
    .font(FONT)
    .fontSize(7.5)
    .text(formatPercent(summary.total > 0 ? 100 : 0), PAGE.margin + COL.share, rowY + 9.5, {
      lineBreak: false,
    });
  doc
    .font(BOLD)
    .fontSize(11)
    .text(formatMoney(summary.total), PAGE.margin, rowY + 7, {
      width: COL.total,
      align: 'right',
      lineBreak: false,
    });
}

function tableHeader(doc: Doc, y: number): number {
  doc.rect(PAGE.margin, y, CONTENT, 22).fill(C.panel);
  doc
    .moveTo(PAGE.margin, y + 22)
    .lineTo(PAGE.margin + CONTENT, y + 22)
    .lineWidth(0.6)
    .stroke(C.line);
  const label = (text: string, x: number, options: PDFKit.Mixins.TextOptions = {}) =>
    doc
      .font(FONT)
      .fontSize(6.5)
      .fillColor(C.muted)
      .text(text, x, y + 8, {
        characterSpacing: 0.6,
        lineBreak: false,
        ...options,
      });
  label('SERVIÇO', PAGE.margin + COL.service);
  label('ATEND.', PAGE.margin + COL.count - 40, { width: 40, align: 'right' });
  label('PARTICIPAÇÃO', PAGE.margin + COL.share);
  label('TOTAL', PAGE.margin, { width: COL.total, align: 'right' });
  return y + 22;
}

function tableRow(doc: Doc, y: number, draw: () => void): void {
  draw();
  doc
    .moveTo(PAGE.margin, y + ROW_H)
    .lineTo(PAGE.margin + CONTENT, y + ROW_H)
    .lineWidth(0.6)
    .stroke(C.line);
}

/** "Página X de Y · Emitido 01/06/2026 09:14" on every page. */
function footers(doc: Doc, report: BillingReport): void {
  const range = doc.bufferedPageRange();
  const issued = `Emitido ${formatDate(report.issuedAt.date)} ${report.issuedAt.time}`;
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Writing below the bottom margin would make pdfkit open a new page
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .moveTo(PAGE.margin, FOOTER_Y - 10)
      .lineTo(PAGE.margin + CONTENT, FOOTER_Y - 10)
      .lineWidth(0.6)
      .stroke(C.line);
    doc.font(FONT).fontSize(6.5).fillColor(C.muted);
    doc.text(
      'Relatório gerado automaticamente pelo HairTech · Documento confidencial',
      PAGE.margin,
      FOOTER_Y,
      {
        lineBreak: false,
      },
    );
    doc.text(`Página ${i - range.start + 1} de ${range.count} · ${issued}`, PAGE.margin, FOOTER_Y, {
      width: CONTENT,
      align: 'right',
      lineBreak: false,
    });
    doc.page.margins.bottom = bottom;
  }
}
