import { latLngToCell } from 'h3-js';
import { describe, expect, it, vi } from 'vitest';
import {
  ObservatoryService,
  type ObservatoryApiClient,
  type ObservatoryRequestOptions,
} from './observatory';

const CELL = latLngToCell(-6.0678, -49.9022, 7);

const mockClient = () => {
  const get = vi.fn();
  const client: ObservatoryApiClient = {
    get: get as ObservatoryApiClient['get'],
  };
  return { get, client };
};

const calledPath = (get: ReturnType<typeof vi.fn>): string =>
  get.mock.calls[0][0] as string;

const calledOptions = (
  get: ReturnType<typeof vi.fn>,
): ObservatoryRequestOptions => get.mock.calls[0][1] as ObservatoryRequestOptions;

describe('ObservatoryService', () => {
  it('requests the public endpoint without filters', async () => {
    const { get, client } = mockClient();
    get.mockResolvedValue({ cells: [] });

    await expect(new ObservatoryService(client).getCells()).resolves.toEqual({
      cells: [],
    });
    expect(calledPath(get)).toBe('/observatory/h3');
    expect(calledOptions(get)).toMatchObject({
      skipAuth: true,
      retryOnUnauthorized: false,
    });
  });

  it('builds the query from filters and never sends coordinates', async () => {
    const { get, client } = mockClient();
    get.mockResolvedValue({ cells: [] });

    await new ObservatoryService(client).getCells({
      h3: CELL,
      k: 2,
      phMin: 5.5,
      phMax: 7,
      from: '2026-01-01',
      to: '2026-12-31',
    });

    const path = calledPath(get);
    expect(path).toBe(
      `/observatory/h3?h3=${CELL}&k=2&phMin=5.5&phMax=7&from=2026-01-01&to=2026-12-31`,
    );
    expect(path).not.toContain('-6.0678');
    expect(path).not.toContain('-49.9022');
    expect(path).not.toContain('lat');
    expect(path).not.toContain('lng');
  });

  it('sends only h3 and k for a near-me query', async () => {
    const { get, client } = mockClient();
    get.mockResolvedValue({ cells: [] });

    await new ObservatoryService(client).getCells({ h3: CELL, k: 0 });

    expect(calledPath(get)).toBe(`/observatory/h3?h3=${CELL}&k=0`);
  });

  it('forwards the abort signal to the client', async () => {
    const { get, client } = mockClient();
    get.mockResolvedValue({ cells: [] });
    const controller = new AbortController();

    await new ObservatoryService(client).getCells({}, controller.signal);

    expect(calledOptions(get).signal).toBe(controller.signal);
  });

  it('blocks invalid ranges before any request', async () => {
    const { get, client } = mockClient();
    const service = new ObservatoryService(client);

    await expect(service.getCells({ phMin: 8, phMax: 5 })).rejects.toThrow('pH mínimo');
    await expect(
      service.getCells({ from: '2026-12-31', to: '2026-01-01' }),
    ).rejects.toThrow('data inicial');
    await expect(service.getCells({ h3: CELL, k: 4 })).rejects.toThrow('raio');
    expect(get).not.toHaveBeenCalled();
  });

  it('propagates API errors unchanged', async () => {
    const { get, client } = mockClient();
    get.mockRejectedValue(new Error('Erro no servidor. Tente novamente em instantes.'));

    await expect(new ObservatoryService(client).getCells()).rejects.toThrow(
      'Erro no servidor',
    );
  });

  it('returns the cells payload as received', async () => {
    const { get, client } = mockClient();
    const payload = {
      cells: [
        {
          h3Index: CELL,
          sampleCount: 3,
          averages: {
            ph: 6.46,
            aluminum: 1.23,
            calcium: 10.01,
            magnesium: 2.35,
            potassium: 3.46,
            phosphorus: 4.56,
          },
        },
      ],
    };
    get.mockResolvedValue(payload);

    await expect(new ObservatoryService(client).getCells()).resolves.toEqual(payload);
  });
});
