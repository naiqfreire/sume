import { cellToLatLng, getResolution, isValidCell, latLngToCell } from 'h3-js';
import { describe, expect, it } from 'vitest';
import {
  MAP_SCALE_HEX,
  METRIC_LABELS,
  OBSERVATORY_RESOLUTION,
  boundaryForCell,
  buildObservatoryQuery,
  cellFromLatLng,
  centerForCell,
  colorForMetricValue,
  fillForCell,
  getMetricRange,
  metricBands,
  phLevelForValue,
  isValidObservatoryCell,
  parseFallbackCoordinates,
  resolveFallbackCell,
  validateObservatoryFilters,
  type ObservatoryCell,
} from './observatory';

const PARAUAPEBAS = { lat: -6.0678, lng: -49.9022 } as const;
const FALLBACK_CELL = latLngToCell(PARAUAPEBAS.lat, PARAUAPEBAS.lng, 7);

const cell = (ph: number, overrides: Partial<ObservatoryCell> = {}): ObservatoryCell => ({
  h3Index: FALLBACK_CELL,
  sampleCount: 2,
  averages: {
    ph,
    aluminum: 1,
    calcium: 2,
    magnesium: 3,
    potassium: 4,
    phosphorus: 5,
  },
  ...overrides,
});

describe('buildObservatoryQuery', () => {
  it('returns an empty query when no filter is set', () => {
    expect(buildObservatoryQuery({})).toBe('');
  });

  it('omits empty strings and trims values', () => {
    expect(
      buildObservatoryQuery({ h3: `  ${FALLBACK_CELL}  `, from: '', to: '  ' }),
    ).toBe(`h3=${FALLBACK_CELL}`);
  });

  it('includes only h3 and k for a near-me query', () => {
    const query = buildObservatoryQuery({ h3: FALLBACK_CELL, k: 1 });
    const params = new URLSearchParams(query);

    expect([...params.keys()].sort()).toEqual(['h3', 'k']);
    expect(params.get('h3')).toBe(FALLBACK_CELL);
    expect(params.get('k')).toBe('1');
  });

  it('omits k when there is no h3 cell (backend rejects k alone)', () => {
    expect(buildObservatoryQuery({ k: 3 })).toBe('');
  });

  it('includes pH range and date bounds when set', () => {
    const params = new URLSearchParams(
      buildObservatoryQuery({
        phMin: 5.5,
        phMax: 7,
        from: '2026-01-01',
        to: '2026-12-31',
      }),
    );

    expect(params.get('phMin')).toBe('5.5');
    expect(params.get('phMax')).toBe('7');
    expect(params.get('from')).toBe('2026-01-01');
    expect(params.get('to')).toBe('2026-12-31');
  });

  it('never emits latitude or longitude keys', () => {
    const params = new URLSearchParams(
      buildObservatoryQuery({ h3: FALLBACK_CELL, k: 2, phMin: 5 }),
    );
    const allowed = new Set(['h3', 'k', 'phMin', 'phMax', 'from', 'to']);

    for (const key of params.keys()) {
      expect(allowed.has(key)).toBe(true);
    }
    expect(params.toString()).not.toContain(String(PARAUAPEBAS.lat));
    expect(params.toString()).not.toContain(String(PARAUAPEBAS.lng));
  });
});

describe('validateObservatoryFilters', () => {
  it('accepts an empty filter set', () => {
    expect(validateObservatoryFilters({})).toBeNull();
  });

  it('rejects phMin greater than phMax before any request', () => {
    expect(validateObservatoryFilters({ phMin: 7, phMax: 5 })).toContain('pH mínimo');
  });

  it('rejects pH outside the 0-14 scale', () => {
    expect(validateObservatoryFilters({ phMin: -0.1 })).toContain('pH');
    expect(validateObservatoryFilters({ phMax: 14.1 })).toContain('pH');
  });

  it('rejects from after to', () => {
    expect(
      validateObservatoryFilters({ from: '2026-12-31', to: '2026-01-01' }),
    ).toContain('data inicial');
  });

  it('rejects k outside the integer 0-3 ring', () => {
    expect(validateObservatoryFilters({ h3: FALLBACK_CELL, k: 4 })).toContain('raio');
    expect(validateObservatoryFilters({ h3: FALLBACK_CELL, k: 1.5 })).toContain('raio');
  });

  it('rejects unparsable dates', () => {
    expect(validateObservatoryFilters({ from: 'not-a-date' })).toContain('data');
  });
});

describe('metric scale', () => {
  const cells = [cell(4), cell(9)];

  it('labels every backend average key in pt-BR', () => {
    expect(METRIC_LABELS).toEqual({
      ph: 'pH',
      aluminum: 'Alumínio',
      calcium: 'Cálcio',
      magnesium: 'Magnésio',
      potassium: 'Potássio',
      phosphorus: 'Fósforo',
    });
  });

  it('computes the dynamic min/max range of the returned cells', () => {
    expect(getMetricRange(cells, 'ph')).toEqual({ min: 4, max: 9 });
    expect(getMetricRange([], 'ph')).toBeNull();
  });

  it('maps the minimum value to the first token and the maximum to the last', () => {
    expect(colorForMetricValue(4, cells, 'ph')).toBe(MAP_SCALE_HEX[0]);
    expect(colorForMetricValue(9, cells, 'ph')).toBe(MAP_SCALE_HEX[4]);
  });

  it('buckets intermediate values across the five tokens', () => {
    expect(colorForMetricValue(5, cells, 'ph')).toBe(MAP_SCALE_HEX[1]);
    expect(colorForMetricValue(6.5, cells, 'ph')).toBe(MAP_SCALE_HEX[2]);
    expect(colorForMetricValue(7.5, cells, 'ph')).toBe(MAP_SCALE_HEX[3]);
  });

  it('uses the middle token for a single-cell result and invalid values', () => {
    expect(colorForMetricValue(6, [cell(6)], 'ph')).toBe(MAP_SCALE_HEX[2]);
    expect(colorForMetricValue(Number.NaN, cells, 'ph')).toBe(MAP_SCALE_HEX[2]);
    expect(colorForMetricValue(6, [], 'ph')).toBe(MAP_SCALE_HEX[2]);
  });

  it('exposes the five documented map-scale colors', () => {
    expect(MAP_SCALE_HEX).toEqual(['#B3261E', '#D9772B', '#E0B93F', '#8CB05A', '#2F6B4F']);
  });
});

describe('pH levels (fixed classes)', () => {
  it('classifies ideal, moderate and critical pH by fixed bounds', () => {
    expect(phLevelForValue(4.9)).toBe('critical');
    expect(phLevelForValue(5)).toBe('moderate');
    expect(phLevelForValue(5.4)).toBe('moderate');
    expect(phLevelForValue(5.5)).toBe('ideal');
    expect(phLevelForValue(6.5)).toBe('ideal');
    expect(phLevelForValue(6.6)).toBe('moderate');
    expect(phLevelForValue(7)).toBe('moderate');
    expect(phLevelForValue(7.1)).toBe('critical');
  });

  it('treats a non-finite pH as moderate', () => {
    expect(phLevelForValue(Number.NaN)).toBe('moderate');
  });

  it('fills pH cells by fixed class, ignoring the relative range', () => {
    const range = [cell(4), cell(9)];

    expect(fillForCell(cell(6), range, 'ph')).toBe(MAP_SCALE_HEX[4]);
    expect(fillForCell(cell(4.5), range, 'ph')).toBe(MAP_SCALE_HEX[0]);
    expect(fillForCell(cell(9), range, 'ph')).toBe(MAP_SCALE_HEX[0]);
    expect(fillForCell(cell(5.2), range, 'ph')).toBe(MAP_SCALE_HEX[2]);
    expect(fillForCell(cell(6.8), range, 'ph')).toBe(MAP_SCALE_HEX[2]);
  });

  it('keeps the relative fill for non-pH metrics', () => {
    const averages = (calcium: number): ObservatoryCell['averages'] => ({
      ph: 6,
      aluminum: 1,
      calcium,
      magnesium: 3,
      potassium: 4,
      phosphorus: 5,
    });
    const lo = cell(6, { averages: averages(2) });
    const hi = cell(6, { averages: averages(10) });
    const range = [lo, hi];

    expect(fillForCell(lo, range, 'calcium')).toBe(MAP_SCALE_HEX[0]);
    expect(fillForCell(hi, range, 'calcium')).toBe(MAP_SCALE_HEX[4]);
  });
});

describe('metric bands', () => {
  it('splits the relative range into five labeled bands', () => {
    const bands = metricBands([cell(4), cell(9)], 'ph');

    expect(bands).toHaveLength(5);
    expect(bands?.[0]).toEqual({ min: 4, max: 5, hex: MAP_SCALE_HEX[0] });
    expect(bands?.[4]).toEqual({ min: 8, max: 9, hex: MAP_SCALE_HEX[4] });
  });

  it('collapses a degenerate range into the single middle band', () => {
    expect(metricBands([cell(6)], 'ph')).toEqual([
      { min: 6, max: 6, hex: MAP_SCALE_HEX[2] },
    ]);
  });

  it('returns null when there are no cells', () => {
    expect(metricBands([], 'ph')).toBeNull();
  });
});

describe('H3 geometry and geolocation fallback', () => {
  it('converts coordinates to a resolution-7 cell', () => {
    const h3 = cellFromLatLng(PARAUAPEBAS.lat, PARAUAPEBAS.lng);

    expect(h3).toBe(FALLBACK_CELL);
    expect(getResolution(h3)).toBe(OBSERVATORY_RESOLUTION);
    expect(isValidObservatoryCell(h3)).toBe(true);
  });

  it('rejects coordinates outside the valid ranges', () => {
    expect(() => cellFromLatLng(91, 0)).toThrow('Latitude');
    expect(() => cellFromLatLng(0, 181)).toThrow('Longitude');
    expect(() => cellFromLatLng(Number.NaN, 0)).toThrow('Latitude');
  });

  it('falls back to the Parauapebas cell at resolution 7', () => {
    expect(resolveFallbackCell()).toBe(FALLBACK_CELL);
    expect(getResolution(resolveFallbackCell())).toBe(7);
  });

  it('uses explicit fallback coordinates when provided', () => {
    expect(resolveFallbackCell({ latitude: -5, longitude: -50 })).toBe(
      latLngToCell(-5, -50, 7),
    );
    expect(resolveFallbackCell({ latitude: 91, longitude: -50 })).toBe(
      latLngToCell(PARAUAPEBAS.lat, -50, 7),
    );
  });

  it('parses fallback coordinates from the public env vars', () => {
    expect(
      parseFallbackCoordinates({
        NEXT_PUBLIC_MAP_FALLBACK_LAT: '-5.5',
        NEXT_PUBLIC_MAP_FALLBACK_LNG: '-50.25',
      }),
    ).toEqual({ latitude: -5.5, longitude: -50.25 });
    expect(parseFallbackCoordinates({})).toEqual({
      latitude: PARAUAPEBAS.lat,
      longitude: PARAUAPEBAS.lng,
    });
    expect(
      parseFallbackCoordinates({
        NEXT_PUBLIC_MAP_FALLBACK_LAT: 'not-a-number',
        NEXT_PUBLIC_MAP_FALLBACK_LNG: '999',
      }),
    ).toEqual({ latitude: PARAUAPEBAS.lat, longitude: PARAUAPEBAS.lng });
  });

  it('rejects cells at the wrong resolution', () => {
    const res6 = latLngToCell(PARAUAPEBAS.lat, PARAUAPEBAS.lng, 6);

    expect(isValidCell(res6)).toBe(true);
    expect(isValidObservatoryCell(res6)).toBe(false);
    expect(isValidObservatoryCell('not-a-cell')).toBe(false);
  });

  it('converts a cell to its boundary polygon and center', () => {
    const boundary = boundaryForCell(FALLBACK_CELL);
    const [centerLat, centerLng] = centerForCell(FALLBACK_CELL);
    const [cellLat, cellLng] = cellToLatLng(FALLBACK_CELL);

    expect(boundary).toHaveLength(6);
    expect(centerLat).toBeCloseTo(cellLat);
    expect(centerLng).toBeCloseTo(cellLng);
    for (const [lat, lng] of boundary) {
      expect(Math.abs(lat - centerLat)).toBeLessThan(0.05);
      expect(Math.abs(lng - centerLng)).toBeLessThan(0.05);
    }
  });
});
