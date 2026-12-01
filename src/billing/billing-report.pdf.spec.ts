import { renderBillingReport } from './billing-report.pdf';
import type { BillingReport } from './dto/billing-response.dto';

const report = (services: number): BillingReport => ({
  period: { dateFrom: '2026-05-01', dateTo: '2026-05-31' },
  summary: {
    total: 18430,
    completed: 161,
    averageTicket: 114.47,
    canceled: 9,
    appointments: 170,
    cancellationRate: 5.3,
  },
  comparison: {
    period: { dateFrom: '2026-04-01', dateTo: '2026-04-30' },
    totalChange: 12.4,
    completedChange: 19,
    averageTicketChange: -0.9,
  },
  weeks: [3120, 4280, 3640, 4690, 2700].map((total, i) => ({
    label: `Sem ${i + 1}`,
    dateFrom: '2026-05-01',
    dateTo: '2026-05-07',
    total,
    completed: 30,
    best: i === 3,
  })),
  byService: Array.from({ length: services }, (_, i) => ({
    id: String(i),
    name: `Serviço ${i + 1}`,
    completed: 1,
    total: 10,
    share: 1,
  })),
  byProfessional: [],
  byCategory: [],
  issuedAt: { date: '2026-06-01', time: '09:14' },
  issuedBy: { id: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f', name: 'Juliette Ferrars' },
});

/** Pages of a pdfkit PDF ("/Type /Page", not "/Type /Pages"). */
const pages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;

describe('renderBillingReport', () => {
  it('renders a one-page PDF for the report model', async () => {
    const pdf = await renderBillingReport(report(8));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pages(pdf)).toBe(1);
  });

  it('continues the service table on new pages when it does not fit', async () => {
    expect(pages(await renderBillingReport(report(60)))).toBeGreaterThan(1);
  });

  it('renders a period with no completed appointments', async () => {
    const empty = report(0);
    Object.assign(empty.summary, { total: 0, completed: 0, averageTicket: 0 });
    empty.weeks.forEach((week) => Object.assign(week, { total: 0, best: false }));
    Object.assign(empty.comparison, { totalChange: null, averageTicketChange: null });
    expect(pages(await renderBillingReport(empty))).toBe(1);
  });
});
