import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resolveFallbackCell,
  type ObservatoryCell,
  type ObservatoryFilters,
} from '../../lib/h3/observatory';
import type { ObservatoryService } from '../../services/observatory';
import { ObservatoryScreen } from './ObservatoryScreen';
import type { ObservatoryMapProps } from './ObservatoryMap';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const FALLBACK_CELL = resolveFallbackCell();

const sampleCell = (h3Index: string, ph: number): ObservatoryCell => ({
  h3Index,
  sampleCount: 3,
  averages: {
    ph,
    aluminum: 1.23,
    calcium: 10.01,
    magnesium: 2.35,
    potassium: 3.46,
    phosphorus: 4.56,
  },
});

type GetCells = ObservatoryService['getCells'];

const setup = (getCells: ReturnType<typeof vi.fn<GetCells>>) => {
  const service = { getCells } as unknown as ObservatoryService;
  const renderMap = vi.fn((props: ObservatoryMapProps) => (
    <div
      data-testid="map"
      data-metric={props.metric}
      data-center={props.centerH3 ?? ''}
      data-cells={props.cells.length}
    />
  ));
  render(<ObservatoryScreen service={service} renderMap={renderMap} />);
  return { service, renderMap };
};

const lastMapProps = (
  renderMap: ReturnType<typeof vi.fn>,
): ObservatoryMapProps =>
  renderMap.mock.calls.at(-1)?.[0] as ObservatoryMapProps;

const stubGeolocation = (
  behavior: 'success' | 'denied' | 'hang',
) => {
  const getCurrentPosition =
    behavior === 'success'
      ? (success: PositionCallback) => {
          success({ coords: { latitude: -6.1, longitude: -49.9 } });
        }
      : behavior === 'denied'
        ? (_success: PositionCallback, error: ErrorCallback) => {
            error({ code: 1, message: 'denied' });
          }
        : () => undefined;
  Object.defineProperty(window.navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
};

type PositionCallback = (position: {
  coords: { latitude: number; longitude: number };
}) => void;
type ErrorCallback = (error: { code: number; message: string }) => void;

describe('ObservatoryScreen', () => {
  it('fetches cells debounced on mount and renders map and legend', async () => {
    const getCells = vi.fn<GetCells>().mockResolvedValue({
      cells: [sampleCell(FALLBACK_CELL, 6.46)],
    });
    const { renderMap } = setup(getCells);

    expect(getCells).not.toHaveBeenCalled();
    expect(await screen.findByText('Nível de pH / Acidez')).toBeTruthy();
    expect(getCells).toHaveBeenCalledWith({}, expect.any(AbortSignal));
    expect(lastMapProps(renderMap).cells).toHaveLength(1);
    expect(screen.getByTestId('map').getAttribute('data-metric')).toBe('ph');
  });

  it('sizes the map and contains Leaflet stacking below the fixed bottom navigation', async () => {
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    const { renderMap } = setup(getCells);

    await screen.findByText('Nenhuma célula encontrada');

    expect(lastMapProps(renderMap).className).toContain('h-[50dvh]');
    expect(lastMapProps(renderMap).className).toContain('relative');
    expect(lastMapProps(renderMap).className).toContain('isolate');
    expect(lastMapProps(renderMap).className).toContain('z-0');
  });

  it('shows the empty state when no cell matches', async () => {
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    setup(getCells);

    expect(await screen.findByText('Nenhuma célula encontrada')).toBeTruthy();
    expect(screen.queryByText(/Legenda —/)).toBeNull();
  });

  it('shows the error and retries the request on demand', async () => {
    const getCells = vi
      .fn<GetCells>()
      .mockRejectedValueOnce(new Error('Erro no servidor. Tente novamente em instantes.'))
      .mockResolvedValue({ cells: [sampleCell(FALLBACK_CELL, 6)] });
    setup(getCells);

    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Nível de pH / Acidez')).toBeTruthy();
    expect(getCells).toHaveBeenCalledTimes(2);
  });

  it('debounces filter changes into a single request', async () => {
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    setup(getCells);
    await screen.findByText('Nenhuma célula encontrada');
    getCells.mockClear();

    fireEvent.change(screen.getByLabelText('pH mínimo'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('pH máximo'), {
      target: { value: '7' },
    });

    await waitFor(() => expect(getCells).toHaveBeenCalledTimes(1));
    expect(getCells.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ phMin: 5, phMax: 7 }),
    );
  });

  it('recolors without refetching when only the metric changes', async () => {
    const getCells = vi.fn<GetCells>().mockResolvedValue({
      cells: [sampleCell(FALLBACK_CELL, 6)],
    });
    const { renderMap } = setup(getCells);
    await screen.findByText('Nível de pH / Acidez');
    getCells.mockClear();

    fireEvent.change(screen.getByLabelText('Indicador'), {
      target: { value: 'calcium' },
    });

    await waitFor(() =>
      expect(lastMapProps(renderMap).metric).toBe('calcium'),
    );
    expect(screen.getByText('Legenda — Cálcio')).toBeTruthy();
    expect(getCells).not.toHaveBeenCalled();
  });

  it('centers on the near-me cell without filtering out other samples', async () => {
    stubGeolocation('success');
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    const { renderMap } = setup(getCells);
    await screen.findByText('Nenhuma célula encontrada');
    getCells.mockClear();

    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));

    const expectedCell = latLngToCell(-6.1, -49.9, 7);
    await waitFor(() =>
      expect(lastMapProps(renderMap).centerH3).toBe(expectedCell),
    );
    expect(lastMapProps(renderMap).centerNonce).toBeGreaterThan(0);
    // Near-me only moves the map: no h3/k query is issued, so cells outside
    // the user's ring stay on the map and no coordinates are sent anywhere.
    expect(getCells).not.toHaveBeenCalled();
  });

  it('requests a new center flight on every near-me click', async () => {
    stubGeolocation('success');
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    const { renderMap } = setup(getCells);
    await screen.findByText('Nenhuma célula encontrada');

    const expectedCell = latLngToCell(-6.1, -49.9, 7);
    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));
    await waitFor(() =>
      expect(lastMapProps(renderMap).centerH3).toBe(expectedCell),
    );
    const firstNonce = lastMapProps(renderMap).centerNonce ?? 0;

    // Same position resolved again (e.g. after dragging the map away): the
    // nonce must still advance so the map flies back to the user.
    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));
    await waitFor(() =>
      expect(lastMapProps(renderMap).centerNonce).toBeGreaterThan(firstNonce),
    );
    expect(lastMapProps(renderMap).centerH3).toBe(expectedCell);
  });

  it('falls back to Parauapebas with a notice when location is denied', async () => {
    stubGeolocation('denied');
    const getCells = vi.fn<GetCells>().mockResolvedValue({ cells: [] });
    const { renderMap } = setup(getCells);
    await screen.findByText('Nenhuma célula encontrada');
    getCells.mockClear();

    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));

    expect(await screen.findByText(/Localização negada/)).toBeTruthy();
    await waitFor(() =>
      expect(lastMapProps(renderMap).centerH3).toBe(FALLBACK_CELL),
    );
    // Fallback centering must not become an h3/k filter query either.
    expect(getCells).not.toHaveBeenCalled();
  });
});
