/**
 * Field names shown to the user (validation messages, audit descriptions).
 * Unknown fields fall back to `Campo "<name>"`.
 */
export const FIELD_LABELS: Record<string, string> = {
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  token: 'Token',
  role: 'Perfil',
  active: 'Status',
  phone: 'Telefone',
  birthDate: 'Data de nascimento',
  notes: 'Observações',
  search: 'Busca',
  rememberMe: 'Manter conectado',
  description: 'Descrição',
  status: 'Status',
  date: 'Data',
  startTime: 'Horário de início',
  endTime: 'Horário de fim',
  read: 'Lida',
  type: 'Tipo',
  professional: 'Perfil profissional',
  categoryId: 'Categoria',
  specialtyId: 'Especialidade',
  durationMinutes: 'Duração',
  price: 'Preço',
  customerId: 'Cliente',
  serviceId: 'Serviço',
  professionalId: 'Profissional',
  timeRanges: 'Faixas de horário',
  dayOfWeek: 'Dia da semana',
};

export function fieldLabel(key: string): string {
  return FIELD_LABELS[key] ?? `Campo "${key}"`;
}
