import { cleanup, render } from '@testing-library/react';
import { cellToLatLng, latLngToCell } from 'h3-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ObservatoryCell } from '../../lib/h3/observatory';
import { ObservatoryMap } from './ObservatoryMap';

const leafletState = vi.hoisted(() => ({
  mapInits: [] as Array<{ options: Record<string, unknown> }>,
  tileLayers: [] as Array<{ url: string; options: Record<string, unknown> }>,
  flyTos: [] as Array<{ center: [number, number]; zoom?: number }>,
  polygons: 0,
  removedMaps: 0,
  reset() {
    this.mapInits.length = 0;
    this.tileLayers.length = 0;
    this.flyTos.length = 0;
    this.polygons = 0;
    this.removedMaps = 0;
  },
}));

vi.mock('leaflet', () => {
  const fakeMap = {
    flyTo(center: [number, number], zoom?: number) {
      leafletState.flyTos.push({ center, zoom });
    },
    remove() {
      leafletState.removedMaps += 1;
    },
    invalidateSize() {
      return undefined;
    },
  };
  return {
    default: {
      map: (_container: unknown, options: Record<string, unknown>) => {
        leafletState.mapInits.push({ options });
        return fakeMap;
      },
      tileLayer: (url: string, options: Record<string, unknown>) => {
        leafletState.tileLayers.push({ url, options });
        return { addTo: () => undefined };
      },
      polygon: () => {
        leafletState.polygons += 1;
        return {
          bindTooltip() {
            return this;
          },
        };
      },
      layerGroup: () => {
        const group = {
          layers: [] as unknown[],
          addTo() {
            return group;
          },
          addLayer(layer: unknown) {
            group.layers.push(layer);
          },
          clearLayers() {
            group.layers = [];
          },
          remove() {
            return undefined;
          },
        };
        return group;
      },
    },
  };
});

afterEach(() => cleanup());
beforeEach(() => leafletState.reset());

const FALLBACK_CELL = latLngToCell(-6.0678, -49.9022, 7);
const NEAR_CELL = latLngToCell(-6.1, -49.9, 7);

const cell = (h3Index: string): ObservatoryCell => ({
  h3Index,
  sampleCount: 1,
  averages: { ph: 6, aluminum: 1, calcium: 2, magnesium: 3, potassium: 4, phosphorus: 5 },
});

describe('ObservatoryMap', () => {
  it('initializes the map once centered on Parauapebas-PA', () => {
    render(<ObservatoryMap cells={[]} metric="ph" />);

    expect(leafletState.mapInits).toHaveLength(1);
    expect(leafletState.mapInits[0]?.options.zoom).toBe(11);
    const center = leafletState.mapInits[0]?.options.center as [number, number];
    const [expectedLat, expectedLng] = cellToLatLng(FALLBACK_CELL);
    expect(center[0]).toBeCloseTo(expectedLat);
    expect(center[1]).toBeCloseTo(expectedLng);
  });

  it('adds OpenStreetMap tiles with attribution', () => {
    render(<ObservatoryMap cells={[]} metric="ph" />);

    expect(leafletState.tileLayers).toHaveLength(1);
    expect(leafletState.tileLayers[0]?.url).toContain('tile.openstreetmap.org');
    expect(String(leafletState.tileLayers[0]?.options.attribution)).toContain(
      'openstreetmap.org',
    );
  });

  it('does not recreate the map when cells or metric change', () => {
    const { rerender } = render(
      <ObservatoryMap cells={[cell(FALLBACK_CELL)]} metric="ph" />,
    );

    rerender(<ObservatoryMap cells={[cell(NEAR_CELL)]} metric="calcium" />);

    expect(leafletState.mapInits).toHaveLength(1);
    expect(leafletState.removedMaps).toBe(0);
  });

  it('flies to the near-me cell when the center changes', () => {
    const { rerender } = render(<ObservatoryMap cells={[]} metric="ph" />);

    rerender(<ObservatoryMap cells={[]} metric="ph" centerH3={NEAR_CELL} />);

    expect(leafletState.flyTos).toHaveLength(1);
    const [expectedLat, expectedLng] = cellToLatLng(NEAR_CELL);
    expect(leafletState.flyTos[0]?.center[0]).toBeCloseTo(expectedLat);
    expect(leafletState.flyTos[0]?.center[1]).toBeCloseTo(expectedLng);
  });

  it('flies again to the same cell when a new center nonce arrives', () => {
    const { rerender } = render(
      <ObservatoryMap cells={[]} metric="ph" centerH3={NEAR_CELL} centerNonce={1} />,
    );
    expect(leafletState.flyTos).toHaveLength(1);

    // Re-rendering with identical props must not re-fly (user may have
    // dragged the map in the meantime; only a new request should move it).
    rerender(
      <ObservatoryMap cells={[]} metric="ph" centerH3={NEAR_CELL} centerNonce={1} />,
    );
    expect(leafletState.flyTos).toHaveLength(1);

    rerender(
      <ObservatoryMap cells={[]} metric="ph" centerH3={NEAR_CELL} centerNonce={2} />,
    );
    expect(leafletState.flyTos).toHaveLength(2);
  });

  it('removes the map on unmount', () => {
    const { unmount } = render(<ObservatoryMap cells={[]} metric="ph" />);

    unmount();

    expect(leafletState.removedMaps).toBe(1);
  });
});
