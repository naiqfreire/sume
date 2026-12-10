import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ObservatoryQueryDto } from './observatory-query.dto.js';

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(ObservatoryQueryDto, payload));

const invalidProperties = async (
  payload: Record<string, unknown>,
): Promise<string[]> => (await errorsFor(payload)).map((error) => error.property);

describe('ObservatoryQueryDto', () => {
  it('accepts an empty query', async () => {
    await expect(errorsFor({})).resolves.toHaveLength(0);
  });

  it('accepts a cell with a ring size and a pH range', async () => {
    await expect(
      errorsFor({
        h3: '872830828ffffff',
        k: '2',
        phMin: '5.5',
        phMax: '7',
      }),
    ).resolves.toHaveLength(0);
  });

  it('converts numeric query strings to numbers', async () => {
    const dto = plainToInstance(ObservatoryQueryDto, {
      k: '2',
      phMin: '5.5',
      phMax: '7',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.k).toBe(2);
    expect(dto.phMin).toBe(5.5);
    expect(dto.phMax).toBe(7);
  });

  it.each([['-1'], ['4'], ['1.5'], ['abc']])(
    'rejects a ring size of %s',
    async (k) => {
      await expect(invalidProperties({ k })).resolves.toContain('k');
    },
  );

  it.each([
    ['phMin', '-0.1'],
    ['phMin', '14.1'],
    ['phMax', '-0.1'],
    ['phMax', '14.1'],
  ])('rejects %s=%s outside the pH scale', async (field, value) => {
    await expect(
      invalidProperties({ [field]: value }),
    ).resolves.toContain(field);
  });

  it('accepts date-only and full ISO date bounds', async () => {
    await expect(
      errorsFor({ from: '2026-12-01', to: '2026-12-10' }),
    ).resolves.toHaveLength(0);
    await expect(
      errorsFor({
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-10T23:59:59.000Z',
      }),
    ).resolves.toHaveLength(0);
  });

  it.each(['from', 'to'])('rejects an invalid %s date', async (field) => {
    await expect(
      invalidProperties({ [field]: 'not-a-date' }),
    ).resolves.toContain(field);
  });
});
