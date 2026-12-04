import type { AppointmentResponseDto } from '../appointment/dto/appointment-response.dto';
import {
  createdMessages,
  firstAccessMailFailedMessages,
  fit,
  staffStatusMessages,
  statusChangedMessages,
  updatedMessages,
} from './notification-messages';

const KENJI = 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a';
const OTHER = '5f2a9c1e-7b3d-4e6a-8c0f-1d2e3f4a5b6c';
const ACTOR = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const APPOINTMENT = {
  id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
  customer: { id: 'c1', name: 'Mariana Costa', phone: '11987654321' },
  service: { id: 's1', name: 'Coloração completa' },
  professional: { id: KENJI, name: 'Kenji Kishimoto' },
  date: '2026-11-20',
  startTime: '14:00',
  endTime: '16:00',
  durationMinutes: 120,
  price: 250,
  status: 'SCHEDULED',
  notes: null,
} satisfies AppointmentResponseDto;
const with_ = (changes: Partial<AppointmentResponseDto>): AppointmentResponseDto => ({
  ...APPOINTMENT,
  ...changes,
});

describe('notification messages', () => {
  it('tells the professional about a new appointment', () => {
    expect(createdMessages({ appointment: APPOINTMENT, actorUserId: ACTOR })).toEqual([
      {
        professionalId: KENJI,
        type: 'INFO',
        title: 'Novo agendamento',
        message: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00.',
      },
    ]);
  });

  describe('updates', () => {
    it('warns the previous professional and tells the new one when it changes hands', () => {
      const after = with_({ professional: { id: OTHER, name: 'Outra Pessoa' } });
      const [previous, next] = updatedMessages({ before: APPOINTMENT, after, actorUserId: ACTOR });
      expect(previous).toMatchObject({
        professionalId: KENJI,
        type: 'WARNING',
        title: 'Agendamento transferido',
      });
      expect(next).toMatchObject({
        professionalId: OTHER,
        type: 'INFO',
        title: 'Novo agendamento',
      });
    });

    it.each([
      ['date', { date: '2026-11-21' }],
      ['time', { startTime: '16:00' }],
      ['service', { service: { id: 's2', name: 'Corte Feminino' } }],
    ])('warns about a new %s, showing the previous one', (_label, changes) => {
      const [notice] = updatedMessages({
        before: APPOINTMENT,
        after: with_(changes),
        actorUserId: ACTOR,
      });
      expect(notice).toMatchObject({ type: 'WARNING', title: 'Agendamento remarcado' });
      expect(notice.message).toContain('(antes: Coloração completa, 20/11/2026 às 14:00)');
    });

    it('warns when the customer changes', () => {
      const after = with_({ customer: { id: 'c2', name: 'João Lima', phone: '11900000000' } });
      const [notice] = updatedMessages({ before: APPOINTMENT, after, actorUserId: ACTOR });
      expect(notice).toMatchObject({ type: 'WARNING', title: 'Agendamento alterado' });
      expect(notice.message).toContain('antes: Mariana Costa');
    });

    it('says nothing when only the notes change', () => {
      const after = with_({ notes: 'Franja curta' });
      expect(updatedMessages({ before: APPOINTMENT, after, actorUserId: ACTOR })).toEqual([]);
    });
  });

  describe('status changes', () => {
    it.each([
      ['CONFIRMED', 'SUCCESS', 'Agendamento confirmado'],
      ['CANCELED', 'ERROR', 'Agendamento cancelado'],
      ['NO_SHOW', 'WARNING', 'Cliente não compareceu'],
    ] as const)('%s -> %s "%s"', (to, type, title) => {
      expect(
        statusChangedMessages({
          appointment: APPOINTMENT,
          from: 'SCHEDULED',
          to,
          actorUserId: ACTOR,
          actorRole: 'RECEPTIONIST',
        }),
      ).toEqual([{ professionalId: KENJI, type, title, message: expect.any(String) }]);
    });

    it.each(['IN_PROGRESS', 'COMPLETED'] as const)('says nothing for %s', (to) => {
      expect(
        statusChangedMessages({
          appointment: APPOINTMENT,
          from: 'CONFIRMED',
          to,
          actorUserId: ACTOR,
          actorRole: 'RECEPTIONIST',
        }),
      ).toEqual([]);
    });
  });

  describe('staff notifications (RN19)', () => {
    const byProfessional = (to: 'COMPLETED' | 'NO_SHOW' | 'CANCELED') => ({
      appointment: APPOINTMENT,
      from: 'IN_PROGRESS' as const,
      to,
      actorUserId: ACTOR,
      actorRole: 'PROFESSIONAL' as const,
    });

    it('tells staff when a professional completes a service', () => {
      expect(staffStatusMessages(byProfessional('COMPLETED'))).toEqual([
        {
          type: 'SUCCESS',
          title: 'Atendimento concluído',
          message: 'Coloração completa de Mariana Costa, 20/11/2026 às 14:00, com Kenji Kishimoto.',
        },
      ]);
    });

    it('tells staff when a professional records a no-show', () => {
      expect(staffStatusMessages(byProfessional('NO_SHOW'))).toEqual([
        expect.objectContaining({ type: 'WARNING', title: 'Cliente não compareceu' }),
      ]);
    });

    it.each(['ADMIN', 'RECEPTIONIST', null] as const)(
      'says nothing to staff when the change is made by %s',
      (actorRole) => {
        expect(staffStatusMessages({ ...byProfessional('COMPLETED'), actorRole })).toEqual([]);
      },
    );

    it('says nothing to staff about other statuses', () => {
      expect(staffStatusMessages(byProfessional('CANCELED'))).toEqual([]);
    });
  });

  it('cuts text that does not fit the column', () => {
    expect(fit('abc', 5)).toBe('abc');
    expect(fit('a'.repeat(300), 255)).toHaveLength(255);
    expect(fit('a'.repeat(300), 255).endsWith('…')).toBe(true);
  });
});

describe('first-access e-mail failure message', () => {
  it('tells the admins whose link failed and where to resend it', () => {
    expect(
      firstAccessMailFailedMessages({
        user: { id: ACTOR, name: 'Ana Souza', email: 'ana.souza@exemplo.com' },
      }),
    ).toEqual([
      {
        type: 'ERROR',
        title: 'E-mail de primeiro acesso não enviado',
        message:
          'Não foi possível enviar o link de primeiro acesso para Ana Souza ' +
          '(ana.souza@exemplo.com). Reenvie o link na tela de Usuários.',
      },
    ]);
  });
});
