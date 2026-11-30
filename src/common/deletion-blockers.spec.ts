import { deletionBlockedMessage } from './deletion-blockers';

describe('deletionBlockedMessage (RN34)', () => {
  it('tells how many records of each kind block the deletion, with their names', () => {
    expect(
      deletionBlockedMessage('esta especialidade', [
        {
          count: 2,
          singular: 'serviço',
          plural: 'serviços',
          names: ['Coloração completa', 'Mechas'],
        },
        { count: 1, singular: 'profissional', plural: 'profissionais', names: ['Kenji Kishimoto'] },
      ]),
    ).toBe(
      'Não é possível excluir esta especialidade porque existem registros vinculados: ' +
        '2 serviços (Coloração completa, Mechas) e 1 profissional (Kenji Kishimoto).',
    );
  });

  it('works without names and leaves out kinds with no records', () => {
    expect(
      deletionBlockedMessage('este cliente', [
        { count: 3, singular: 'agendamento', plural: 'agendamentos' },
        { count: 0, singular: 'serviço', plural: 'serviços' },
      ]),
    ).toBe(
      'Não é possível excluir este cliente porque existem registros vinculados: 3 agendamentos.',
    );
  });

  it('shows up to 5 names and counts the rest', () => {
    const names = ['A', 'B', 'C', 'D', 'E'];
    expect(
      deletionBlockedMessage('esta categoria', [
        { count: 8, singular: 'serviço', plural: 'serviços', names },
      ]),
    ).toBe(
      'Não é possível excluir esta categoria porque existem registros vinculados: ' +
        '8 serviços (A, B, C, D, E e mais 3).',
    );
  });

  it('falls back to a generic message when no kind has records', () => {
    expect(deletionBlockedMessage('este serviço', [])).toBe(
      'Não é possível excluir este serviço porque existem registros vinculados.',
    );
  });
});
