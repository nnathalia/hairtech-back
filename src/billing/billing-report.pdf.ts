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
  goldLight: '#D9B43E',
  goldDeep: '#B38D1A',
  goldSoft: '#F6EBC2',
  goldText: '#8A6D12',
  ink: '#1C1F1D',
  muted: '#7D837E',
  line: '#E4E2DA',
  panel: '#F8F7F3',
  white: '#FFFFFF',
};

/**
 * The front-end's fonts: Schibsted Grotesk for headings and figures, Hanken Grotesk for text
 * (both OFL, from @fontsource). Registered by name in each document.
 */
const FONTS = {
  regular: fontFile('hanken-grotesk', 400),
  medium: fontFile('hanken-grotesk', 500),
  semibold: fontFile('hanken-grotesk', 600),
  heading: fontFile('schibsted-grotesk', 600),
  headingBold: fontFile('schibsted-grotesk', 700),
};
type Font = keyof typeof FONTS;

function fontFile(family: string, weight: number): string {
  return require.resolve(`@fontsource/${family}/files/${family}-latin-${weight}-normal.woff`);
}

const PAGE = { width: 595.28, height: 841.89, margin: 42, top: 36 };
const CONTENT = PAGE.width - PAGE.margin * 2;
/** Top of the footer text. */
const FOOTER_Y = PAGE.height - 38;
/** Where the content of a page must stop, leaving room for the footer. */
const CONTENT_BOTTOM = FOOTER_Y - 13;

type Doc = PDFKit.PDFDocument;

/**
 * The billing report as a PDF (A4). Draws exactly the figures it receives (the same ones
 * GET /billing returns for the period, RN45): nothing is recomputed here.
 */
export function renderBillingReport(report: BillingReport): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: PAGE.top, bottom: PAGE.top, left: PAGE.margin, right: PAGE.margin },
    bufferPages: true,
    info: {
      Title: `Relatório de Faturamento — ${formatPeriod(report.period)}`,
      Author: report.issuedBy.name,
      Creator: 'HairTech',
    },
  });
  for (const [name, file] of Object.entries(FONTS)) doc.registerFont(name, file);

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  let y = header(doc, PAGE.top);
  y = titleAndMeta(doc, report, y + 18);
  y = cards(doc, report, y + 16);
  y = weeklyChart(doc, report, y + 14);
  serviceTable(doc, report, y + 14);
  footers(doc, report);

  doc.end();
  return done;
}

/** Sets font, size and color in one go. */
function style(doc: Doc, font: Font, size: number, color: string): Doc {
  return doc.font(font).fontSize(size).fillColor(color);
}

/** A rectangle path with each corner rounded (or not) on its own. */
function roundedPath(
  doc: Doc,
  x: number,
  y: number,
  w: number,
  h: number,
  r: { tl?: number; tr?: number; br?: number; bl?: number },
): Doc {
  const { tl = 0, tr = 0, br = 0, bl = 0 } = r;
  // Control point distance that approximates a quarter circle with a cubic curve
  const k = 0.4477;
  doc.moveTo(x + tl, y).lineTo(x + w - tr, y);
  if (tr) doc.bezierCurveTo(x + w - tr * k, y, x + w, y + tr * k, x + w, y + tr);
  doc.lineTo(x + w, y + h - br);
  if (br) doc.bezierCurveTo(x + w, y + h - br * k, x + w - br * k, y + h, x + w - br, y + h);
  doc.lineTo(x + bl, y + h);
  if (bl) doc.bezierCurveTo(x + bl * k, y + h, x, y + h - bl * k, x, y + h - bl);
  doc.lineTo(x, y + tl);
  if (tl) doc.bezierCurveTo(x, y + tl * k, x + tl * k, y, x + tl, y);
  return doc.closePath();
}

function header(doc: Doc, y: number): number {
  const size = 27;
  brandIcon(doc, PAGE.margin, y, size);
  const textX = PAGE.margin + size + 8;
  style(doc, 'headingBold', 12.5, C.ink).text('HairTech', textX, y + 1, { lineBreak: false });
  style(doc, 'semibold', 6.5, C.green).text('VERSÃO 1.0', textX, y + 18, {
    characterSpacing: 0.6,
    lineBreak: false,
  });
  const right = (text: string, top: number, font: Font, size: number, spacing = 0) =>
    style(doc, font, size, C.muted).text(text, PAGE.margin, top, {
      width: CONTENT,
      align: 'right',
      characterSpacing: spacing,
      lineBreak: false,
    });
  right('DOCUMENTO FINANCEIRO', y + 3.5, 'semibold', 6.5, 0.6);
  right('Confidencial · uso interno', y + 14.5, 'regular', 7.5);
  const lineY = y + 40.5;
  doc
    .moveTo(PAGE.margin, lineY)
    .lineTo(PAGE.margin + CONTENT, lineY)
    .lineWidth(1.1)
    .stroke(C.greenDark);
  return lineY;
}

/** Height of the scissors relative to the square, as in the brand model (lots of padding). */
const ICON_GLYPH = 0.5;

/** The HairTech symbol: scissors centered on a gold rounded square, with generous padding. */
function brandIcon(doc: Doc, x: number, y: number, size: number): void {
  const gradient = doc
    .linearGradient(x, y, x + size, y + size)
    .stop(0, C.goldLight)
    .stop(1, C.goldDeep);
  doc.roundedRect(x, y, size, size, size * 0.24).fill(gradient);
  // The scissors' paths come from docs/assets/icon.svg, where (with the stroke) they span
  // x 322–469 and y 100–250, centered on (395.5, 175). Scale them down and center them.
  const s = (size * ICON_GLYPH) / 150;
  const px = (v: number) => x + size / 2 + (v - 395.5) * s;
  const py = (v: number) => y + size / 2 + (v - 175) * s;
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
  style(doc, 'headingBold', 20, C.ink).text('Relatório de Faturamento', PAGE.margin, y + 1.5, {
    lineBreak: false,
  });
  const top = y + 33;
  const columns: [string, string][] = [
    ['PERÍODO DE APURAÇÃO', formatPeriod(report.period)],
    ['BASE DE CÁLCULO', 'Atendimentos concluídos'],
    ['EMITIDO EM', formatDate(report.issuedAt.date)],
    ['RESPONSÁVEL', report.issuedBy.name],
  ];
  const widths = [127.5, 132, 73.5, CONTENT - 333];
  let x = PAGE.margin;
  columns.forEach(([label, value], i) => {
    style(doc, 'semibold', 6.5, C.muted).text(label, x, top, {
      width: widths[i] - 8,
      characterSpacing: 0.6,
      lineBreak: false,
    });
    style(doc, 'medium', 9, C.ink).text(value, x, top + 11, {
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

  const gap = 10;
  const width = (CONTENT - gap * 3) / 4;
  const height = 96;
  const pad = 11;
  items.forEach((item, i) => {
    const x = PAGE.margin + i * (width + gap);
    doc
      .roundedRect(x, y, width, height, 6)
      .lineWidth(0.6)
      .fillAndStroke(item.dark ? C.green : C.panel, item.dark ? C.green : C.line);
    // Icon tile
    doc.roundedRect(x + pad, y + pad, 21, 21, 5).fill(item.dark ? '#4A7262' : C.greenSoft);
    cardIcon(doc, i, x + pad, y + pad, item.dark ? C.goldSoft : C.green);
    const text = item.dark ? C.white : C.ink;
    const soft = item.dark ? '#CFE0D7' : C.muted;
    style(doc, 'semibold', 6.5, soft).text(item.label, x + pad, y + 41, {
      width: width - pad * 2,
      characterSpacing: 0.5,
      lineBreak: false,
    });
    style(doc, 'headingBold', 15, text).text(item.value, x + pad, y + 53, {
      width: width - pad * 2,
      lineBreak: false,
    });
    style(doc, 'regular', 7, soft).text(item.note, x + pad, y + 76, {
      width: width - pad * 2,
      ellipsis: true,
      lineBreak: false,
    });
  });
  return y + height;
}

/** Line icons of the cards, drawn in a 21 × 21 tile: wallet, double check, "$" and "ban". */
function cardIcon(doc: Doc, index: number, x: number, y: number, color: string): void {
  doc
    .save()
    .translate(x, y)
    .scale(21 / 18);
  doc.lineWidth(1.1).lineCap('round').lineJoin('round').strokeColor(color);
  switch (index) {
    case 0: // wallet
      doc.roundedRect(4, 5.5, 10, 7.5, 1.5).stroke();
      doc.moveTo(11, 8.2).lineTo(14, 8.2).lineTo(14, 10.5).lineTo(11, 10.5).closePath().stroke();
      break;
    case 1: // double check
      doc.moveTo(3.5, 9.5).lineTo(6, 12).lineTo(10.5, 6.5).stroke();
      doc.moveTo(8.5, 11).lineTo(9.5, 12).lineTo(14.5, 6.5).stroke();
      break;
    case 2: // dollar sign
      style(doc, 'semibold', 10, color).text('$', 0, 3.2, {
        width: 18,
        align: 'center',
        lineBreak: false,
      });
      break;
    default: // ban
      doc.circle(9, 9, 4.6).stroke();
      doc.moveTo(5.8, 5.8).lineTo(12.2, 12.2).stroke();
  }
  doc.restore();
}

/** A four-pointed sparkle (the "best week" badge). */
function sparkle(doc: Doc, cx: number, cy: number, r: number, color: string): void {
  const i = r * 0.28;
  doc
    .moveTo(cx, cy - r)
    .quadraticCurveTo(cx + i, cy - i, cx + r, cy)
    .quadraticCurveTo(cx + i, cy + i, cx, cy + r)
    .quadraticCurveTo(cx - i, cy + i, cx - r, cy)
    .quadraticCurveTo(cx - i, cy - i, cx, cy - r)
    .closePath()
    .lineWidth(0.8)
    .lineJoin('round')
    .stroke(color);
}

/** Title and subtitle of a section; returns where its body starts. */
function sectionTitle(doc: Doc, title: string, subtitle: string, y: number): number {
  style(doc, 'heading', 11, C.ink).text(title, PAGE.margin, y, { lineBreak: false });
  style(doc, 'regular', 7.5, C.muted).text(subtitle, PAGE.margin, y + 15.5, { lineBreak: false });
  return y + 36;
}

function weeklyChart(doc: Doc, report: BillingReport, y: number): number {
  const { weeks } = report;
  const subtitle = isWholeMonth(report.period)
    ? `Distribuição do período · ${monthYear(report.period.dateFrom)}`
    : `Distribuição do período · ${formatPeriod(report.period)}`;
  const panelY = sectionTitle(doc, 'Faturamento por semana', subtitle, y);

  const best = weeks.find((w) => w.best);
  if (best) {
    const badge = `Melhor: ${best.label}`;
    doc.font('semibold').fontSize(7.5);
    const textW = doc.widthOfString(badge);
    const w = textW + 32;
    const h = 16.5;
    const bx = PAGE.margin + CONTENT - w;
    const by = y + 3;
    doc.roundedRect(bx, by, w, h, h / 2).fill(C.goldSoft);
    sparkle(doc, bx + 12, by + h / 2, 3.6, C.goldText);
    doc.fillColor(C.goldText).text(badge, bx + 20, by + 4.3, { lineBreak: false });
  }

  const panelH = 130;
  doc
    .roundedRect(PAGE.margin, panelY, CONTENT, panelH, 6)
    .lineWidth(0.6)
    .fillAndStroke(C.panel, C.line);

  const max = Math.max(0, ...weeks.map((w) => w.total));
  const inset = 2;
  const slot = (CONTENT - inset * 2) / Math.max(weeks.length, 1);
  const barW = Math.min(39, slot * 0.6);
  const baseY = panelY + panelH - 28;
  const maxH = panelH - 58;
  // Many bars leave no room for the value above each one
  const showValues = weeks.length <= 10;

  weeks.forEach((week, i) => {
    const cx = PAGE.margin + inset + slot * i + slot / 2;
    const h = max > 0 ? Math.max((week.total / max) * maxH, week.total > 0 ? 3 : 0) : 0;
    const color = week.best ? C.gold : C.green;
    if (h > 0) {
      const r = Math.min(4, h / 2, barW / 2);
      roundedPath(doc, cx - barW / 2, baseY - h, barW, h, { tl: r, tr: r }).fill(color);
    }
    if (showValues) {
      style(doc, 'semibold', 7.5, week.best ? C.goldText : C.greenDark).text(
        formatMoneyWhole(week.total),
        cx - slot / 2,
        baseY - h - 14,
        { width: slot, align: 'center', lineBreak: false },
      );
    }
    style(doc, 'medium', 7.5, C.muted).text(week.label, cx - slot / 2, baseY + 8, {
      width: slot,
      align: 'center',
      lineBreak: false,
    });
  });
  if (max === 0) {
    style(doc, 'regular', 8, C.muted).text(
      'Nenhum atendimento concluído no período',
      PAGE.margin,
      panelY + panelH / 2 - 10,
      { width: CONTENT, align: 'center', lineBreak: false },
    );
  }
  return panelY + panelH;
}

/** Columns of the service table, from the left of the content: count is centered on its x. */
const COL = { service: 12, count: 227, share: 260, total: CONTENT - 12 };
const HEAD_H = 27;
const ROW_H = 29;
const TOTAL_H = 33;
const TABLE_R = 6;

function serviceTable(doc: Doc, report: BillingReport, y: number): void {
  const { byService, summary } = report;
  if (y + 36 + HEAD_H + ROW_H * 2 + TOTAL_H > CONTENT_BOTTOM) {
    doc.addPage();
    y = PAGE.top;
  }
  let tableTop = sectionTitle(
    doc,
    'Faturamento por serviço',
    'Ordenado por receita · participação relativa ao total do período',
    y,
  );
  let rowY = tableHeader(doc, tableTop);
  const maxShare = Math.max(0, ...byService.map((s) => s.share));
  /** Starts the table again on a new page, closing the border of the part on this one. */
  const breakPage = () => {
    tableBorder(doc, tableTop, rowY);
    doc.addPage();
    tableTop = PAGE.top;
    rowY = tableHeader(doc, tableTop);
  };

  if (!byService.length) {
    style(doc, 'regular', 8.5, C.muted).text(
      'Nenhum atendimento concluído no período',
      PAGE.margin + COL.service,
      rowY + 10,
      { lineBreak: false },
    );
    rowLine(doc, rowY + ROW_H);
    rowY += ROW_H;
  }

  for (const [index, service] of byService.entries()) {
    // The last row keeps the total with it, so the total never starts a page alone
    const last = index === byService.length - 1;
    if (rowY + ROW_H + (last ? TOTAL_H : 0) > CONTENT_BOTTOM) breakPage();
    const top = rowY;
    style(doc, 'medium', 8.5, C.ink).text(service.name, PAGE.margin + COL.service, top + 10, {
      width: COL.count - COL.service - 30,
      ellipsis: true,
      lineBreak: false,
    });
    doc.text(String(service.completed), PAGE.margin + COL.count - 20, top + 10, {
      width: 40,
      align: 'center',
      lineBreak: false,
    });
    const barMax = 90;
    const barW = maxShare > 0 ? Math.max((service.share / maxShare) * barMax, 4) : 4;
    doc.roundedRect(PAGE.margin + COL.share, top + 12.5, barW, 4, 2).fill(C.green);
    style(doc, 'regular', 7.5, C.muted).text(
      formatPercent(service.share),
      PAGE.margin + COL.share + barW + 7,
      top + 10.5,
      { lineBreak: false },
    );
    style(doc, 'semibold', 8.5, C.ink).text(formatMoney(service.total), PAGE.margin, top + 10, {
      width: COL.total,
      align: 'right',
      lineBreak: false,
    });
    rowLine(doc, top + ROW_H);
    rowY += ROW_H;
  }

  // Total of the period
  if (rowY + TOTAL_H > CONTENT_BOTTOM) breakPage();
  roundedPath(doc, PAGE.margin, rowY, CONTENT, TOTAL_H, { bl: TABLE_R, br: TABLE_R }).fill(
    C.greenSoft,
  );
  style(doc, 'semibold', 9, C.greenDark).text(
    'Total do período',
    PAGE.margin + COL.service,
    rowY + 12,
    { lineBreak: false },
  );
  style(doc, 'medium', 9, C.greenDark).text(
    String(summary.completed),
    PAGE.margin + COL.count - 20,
    rowY + 12,
    { width: 40, align: 'center', lineBreak: false },
  );
  doc.text(formatPercent(summary.total > 0 ? 100 : 0), PAGE.margin + COL.share, rowY + 12, {
    lineBreak: false,
  });
  style(doc, 'headingBold', 13, C.greenDark).text(
    formatMoney(summary.total),
    PAGE.margin,
    rowY + 9,
    { width: COL.total, align: 'right', lineBreak: false },
  );
  tableBorder(doc, tableTop, rowY + TOTAL_H);
}

function tableHeader(doc: Doc, y: number): number {
  roundedPath(doc, PAGE.margin, y, CONTENT, HEAD_H, { tl: TABLE_R, tr: TABLE_R }).fill(C.panel);
  rowLine(doc, y + HEAD_H);
  const label = (text: string, x: number, options: PDFKit.Mixins.TextOptions = {}) =>
    style(doc, 'semibold', 6.5, C.muted).text(text, x, y + 10.5, {
      characterSpacing: 0.6,
      lineBreak: false,
      ...options,
    });
  label('SERVIÇO', PAGE.margin + COL.service);
  label('ATEND.', PAGE.margin + COL.count - 30, { width: 60, align: 'center' });
  label('PARTICIPAÇÃO', PAGE.margin + COL.share);
  label('TOTAL', PAGE.margin, { width: COL.total, align: 'right' });
  return y + HEAD_H;
}

function rowLine(doc: Doc, y: number): void {
  doc
    .moveTo(PAGE.margin, y)
    .lineTo(PAGE.margin + CONTENT, y)
    .lineWidth(0.6)
    .stroke(C.line);
}

/** The rounded border around the part of the table on one page. */
function tableBorder(doc: Doc, top: number, bottom: number): void {
  doc
    .roundedRect(PAGE.margin, top, CONTENT, bottom - top, TABLE_R)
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
      .moveTo(PAGE.margin, FOOTER_Y - 12)
      .lineTo(PAGE.margin + CONTENT, FOOTER_Y - 12)
      .lineWidth(0.6)
      .stroke(C.line);
    style(doc, 'regular', 6.5, C.muted);
    doc.text(
      'Relatório gerado automaticamente pelo HairTech · Documento confidencial',
      PAGE.margin,
      FOOTER_Y,
      { lineBreak: false },
    );
    doc.text(`Página ${i - range.start + 1} de ${range.count} · ${issued}`, PAGE.margin, FOOTER_Y, {
      width: CONTENT,
      align: 'right',
      lineBreak: false,
    });
    doc.page.margins.bottom = bottom;
  }
}
