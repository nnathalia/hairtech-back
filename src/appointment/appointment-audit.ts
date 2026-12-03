/** How an appointment is named in the audit trail: "Mariana Costa, Coloração completa, 20/11/2026 às 14:00" */
export function appointmentName(a: {
  customer: { name: string };
  service: { name: string };
  date: string;
  startTime: string;
}): string {
  const [year, month, day] = a.date.split('-');
  const date = year && month && day ? `${day}/${month}/${year}` : a.date;
  return `${a.customer.name}, ${a.service.name}, ${date} às ${a.startTime.slice(0, 5)}`;
}
