/** How an appointment is named in the audit trail: "Mariana Costa, Coloração completa, 2026-11-20 14:00" */
export function appointmentName(a: {
  customer: { name: string };
  service: { name: string };
  date: string;
  startTime: string;
}): string {
  return `${a.customer.name}, ${a.service.name}, ${a.date} ${a.startTime}`;
}
