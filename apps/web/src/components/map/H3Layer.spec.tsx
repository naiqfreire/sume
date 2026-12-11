import { cleanup, render } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import type { Map as LeafletMap } from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_SCALE_HEX, type ObservatoryCell } from '../../lib/h3/observatory';
import { H3Layer } from './H3Layer';

const leafletState = vi.hoisted(() => ({
  polygons: [] as Array<{
    latlngs: Array<[number, number]>;
    options: Record<string, unknown>;
    tooltip: string | null;
  }>,
  groups: [] as Array<{ layers: unknown[]; cleared: number; removed: boolean }>,
  reset() {
    this.polygons.length = 0;
    this.groups.length = 0;
  },
}));

vi.mock('leaflet', () => ({
  default: {
    polygon: (latlngs: Array<[number, number]>, options: Record<string, unknown>) => {
      const polygon = {
        latlngs,
        options,
        tooltip: null as string | null,
        bindTooltip(content: string) {
          polygon.tooltip = content;
          return polygon;
        },
      };
      leafletState.polygons.push(polygon);
      return polygon;
    },
    layerGroup: () => {
      const group = {
        layers: [] as unknown[],
        cleared: 0,
        removed: false,
        addTo() {
          return group;
        },
        addLayer(layer: unknown) {
          group.layers.push(layer);
        },
        clearLayers() {
          group.cleared += 1;
          group.layers = [];
        },
        remove() {
          group.removed = true;
        },
      };
      leafletState.groups.push(group);
      return group;
    },
  },
}));

afterEach(() => cleanup());
beforeEach(() => leafletState.reset());

const CELL = latLngToCell(-6.0678, -49.9022, 7);
const CELL_2 = latLngToCell(-6.2, -49.8, 7);
const CELL_3 = latLngToCell(-6.0, -50.0, 7);

const cell = (h3Index: string, ph: number): ObservatoryCell => ({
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

const fakeMap = {} as LeafletMap;

describe('H3Layer', () => {
  it('fills pH polygons by the fixed acidity class', () => {
    const cells = [cell(CELL, 4.5), cell(CELL_2, 6), cell(CELL_3, 5.2)];
    render(<H3Layer map={fakeMap} cells={cells} metric="ph" />);

    expect(leafletState.polygons).toHaveLength(3);
    for (const polygon of leafletState.polygons) {
      expect(polygon.latlngs).toHaveLength(6);
      expect(polygon.options).toMatchObject({ fillOpacity: 0.55, weight: 1 });
    }
    // Critical (red), ideal (green), moderate (yellow) — fixed classes.
    expect(leafletState.polygons[0]?.options.fillColor).toBe(MAP_SCALE_HEX[0]);
    expect(leafletState.polygons[1]?.options.fillColor).toBe(MAP_SCALE_HEX[4]);
    expect(leafletState.polygons[2]?.options.fillColor).toBe(MAP_SCALE_HEX[2]);
  });

  it('binds a tooltip with the sample count and rounded pt-BR averages', () => {
    render(<H3Layer map={fakeMap} cells={[cell(CELL, 6.46)]} metric="ph" />);

    const tooltip = leafletState.polygons[0]?.tooltip ?? '';
    expect(tooltip).toContain('3 amostras');
    expect(tooltip).toContain('pH: 6,46');
    expect(tooltip).toContain('Alumínio: 1,23');
    expect(tooltip).toContain('Fósforo: 4,56');
  });

  it('rebuilds the polygons when the metric changes instead of stacking them', () => {
    const cells = [cell(CELL, 4), cell(CELL_2, 9)];
    const { rerender } = render(<H3Layer map={fakeMap} cells={cells} metric="ph" />);

    rerender(<H3Layer map={fakeMap} cells={cells} metric="aluminum" />);

    const group = leafletState.groups[0];
    expect(group?.layers).toHaveLength(2);
    expect(group?.cleared).toBeGreaterThanOrEqual(1);
    // Every cell averages the same aluminum value, so the middle token wins.
    expect(leafletState.polygons.at(-1)?.options.fillColor).toBe(MAP_SCALE_HEX[2]);
  });

  it('empties the layer when no cell is returned', () => {
    const { rerender } = render(
      <H3Layer map={fakeMap} cells={[cell(CELL, 4)]} metric="ph" />,
    );

    rerender(<H3Layer map={fakeMap} cells={[]} metric="ph" />);

    expect(leafletState.groups[0]?.layers).toHaveLength(0);
  });

  it('removes the layer group on unmount', () => {
    const { unmount } = render(
      <H3Layer map={fakeMap} cells={[cell(CELL, 4)]} metric="ph" />,
    );

    unmount();

    expect(leafletState.groups[0]?.removed).toBe(true);
  });
});
