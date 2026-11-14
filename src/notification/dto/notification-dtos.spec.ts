import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ListNotificationsQueryDto } from './notification.dto';

const check = (query: Record<string, unknown>) => {
  const dto = plainToInstance(ListNotificationsQueryDto, query);
  const messages = validateSync(dto, { whitelist: true }).flatMap((error) =>
    Object.values(error.constraints ?? {}),
  );
  return { dto, messages };
};

describe('ListNotificationsQueryDto', () => {
  it('reuses the shared pagination and has no filter by default', () => {
    const { dto, messages } = check({});
    expect(messages).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 20 });
    expect(dto.read).toBeUndefined();
  });

  it('turns read=false and read=true from the query string into booleans', () => {
    expect(check({ read: 'false' }).dto.read).toBe(false);
    expect(check({ read: 'true' }).dto.read).toBe(true);
  });

  it.each(['sim', '0', 'FALSE'])('rejects read=%s', (read) => {
    expect(check({ read }).messages).toContain('O filtro read deve ser true ou false');
  });

  it('accepts the four types and rejects others', () => {
    for (const type of ['INFO', 'SUCCESS', 'WARNING', 'ERROR']) {
      expect(check({ type }).messages).toEqual([]);
    }
    expect(check({ type: 'WARING' }).messages).toContain('Tipo inválido');
  });
});
