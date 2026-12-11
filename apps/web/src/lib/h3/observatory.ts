import { cellToBoundary, cellToLatLng, getResolution, isValidCell, latLngToCell } from 'h3-js';

/**
 * Pure H3/query helpers for the public observatory (FR04/FR05).
 *
 * Privacy contract: this module only ever handles H3 cell indexes. Raw
 * latitude/longitude exist solely as the transient input of
 * `cellFromLatLng` and are never forwarded to the observatory request.
 */

export const OBSERVATORY_RESOLUTION = 7;

export const DEFAULT_FALLBACK_LATITUDE = -6.0678;
export const DEFAULT_FALLBACK_LONGITUDE = -49.9022;

export type ObservatoryMetric =
  | 'ph'
  | 'aluminum'
  | 'calcium'
  | 'magnesium'
  | 'potassium'
  | 'phosphorus';

export const METRICS: readonly ObservatoryMetric[] = [
  'ph',
  'aluminum',
  'calcium',
  'magnesium',
  'potassium',
  'phosphorus',
];

export const METRIC_LABELS: Record<ObservatoryMetric, string> = {
  ph: 'pH',
  aluminum: 'Alumínio',
  calcium: 'Cálcio',
  magnesium: 'Magnésio',
  potassium: 'Potássio',
  phosphorus: 'Fósforo',
};

export interface ObservatoryAverages {
  ph: number;
  aluminum: number;
  calcium: number;
  magnesium: number;
  potassium: number;
  phosphorus: number;
}

export interface ObservatoryCell {
  h3Index: string;
  sampleCount: number;
  averages: ObservatoryAverages;
}

export interface ObservatoryResponse {
  cells: ObservatoryCell[];
}

export interface ObservatoryFilters {
  h3?: string;
  k?: number;
  phMin?: number;
  phMax?: number;
  from?: string;
  to?: string;
}

/**
 * Leaflet fills need a concrete color string, so the `--map-scale-*` tokens
 * from `globals.css` are mirrored here as the single hex source for polygons.
 * Keep both lists in sync with the design tokens table.
 */
export const MAP_SCALE_TOKENS = [
  '--map-scale-1',
  '--map-scale-2',
  '--map-scale-3',
  '--map-scale-4',
  '--map-scale-5',
] as const;

export const MAP_SCALE_HEX: readonly string[] = [
  '#B3261E',
  '#D9772B',
  '#E0B93F',
  '#8CB05A',
  '#2F6B4F',
];

const MIDDLE_SCALE_INDEX = 2;

function normalized(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Builds the query string for `GET /api/v1/observatory/h3`.
 * Empty filters are omitted and `k` is only emitted alongside `h3`, because
 * the backend rejects a ring size without a cell.
 */
export function buildObservatoryQuery(filters: ObservatoryFilters): string {
  const params = new URLSearchParams();

  const h3 = normalized(filters.h3);
  if (h3 !== undefined) {
    params.set('h3', h3);
    if (filters.k !== undefined && Number.isFinite(filters.k)) {
      params.set('k', String(filters.k));
    }
  }
  if (filters.phMin !== undefined && Number.isFinite(filters.phMin)) {
    params.set('phMin', String(filters.phMin));
  }
  if (filters.phMax !== undefined && Number.isFinite(filters.phMax)) {
    params.set('phMax', String(filters.phMax));
  }
  const from = normalized(filters.from);
  if (from !== undefined) {
    params.set('from', from);
  }
  const to = normalized(filters.to);
  if (to !== undefined) {
    params.set('to', to);
  }

  return params.toString();
}

/**
 * Returns a pt-BR error message when the filters cannot be sent to the API,
 * or `null` when they are valid. Callers must block the request on error.
 */
export function validateObservatoryFilters(filters: ObservatoryFilters): string | null {
  if (
    filters.phMin !== undefined &&
    (!Number.isFinite(filters.phMin) || filters.phMin < 0 || filters.phMin > 14)
  ) {
    return 'O pH mínimo deve estar entre 0 e 14.';
  }
  if (
    filters.phMax !== undefined &&
    (!Number.isFinite(filters.phMax) || filters.phMax < 0 || filters.phMax > 14)
  ) {
    return 'O pH máximo deve estar entre 0 e 14.';
  }
  if (
    filters.phMin !== undefined &&
    filters.phMax !== undefined &&
    filters.phMin > filters.phMax
  ) {
    return 'O pH mínimo não pode ser maior que o pH máximo.';
  }

  if (
    filters.k !== undefined &&
    (!Number.isInteger(filters.k) || filters.k < 0 || filters.k > 3)
  ) {
    return 'O raio de busca deve ser um número inteiro entre 0 e 3.';
  }

  const from = normalized(filters.from);
  const to = normalized(filters.to);
  const fromDate = from === undefined ? undefined : new Date(from);
  const toDate = to === undefined ? undefined : new Date(to);

  if (fromDate !== undefined && Number.isNaN(fromDate.getTime())) {
    return 'A data inicial é inválida.';
  }
  if (toDate !== undefined && Number.isNaN(toDate.getTime())) {
    return 'A data final é inválida.';
  }
  if (
    fromDate !== undefined &&
    toDate !== undefined &&
    fromDate.getTime() > toDate.getTime()
  ) {
    return 'A data inicial não pode ser posterior à data final.';
  }

  return null;
}

export interface MetricRange {
  min: number;
  max: number;
}

export function getMetricRange(
  cells: readonly ObservatoryCell[],
  metric: ObservatoryMetric,
): MetricRange | null {
  if (cells.length === 0) {
    return null;
  }
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const cell of cells) {
    const value = cell.averages[metric];
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

/**
 * Maps a metric value onto the five-step map scale using the dynamic
 * min/max range of the currently returned cells. A single-cell result (or a
 * missing/non-finite value) renders with the middle token.
 */
export function colorForMetricValue(
  value: number,
  cells: readonly ObservatoryCell[],
  metric: ObservatoryMetric,
): string {
  const range = getMetricRange(cells, metric);
  if (range === null || !Number.isFinite(value) || range.max <= range.min) {
    return MAP_SCALE_HEX[MIDDLE_SCALE_INDEX] as string;
  }

  const position = (value - range.min) / (range.max - range.min);
  const index = Math.min(
    MAP_SCALE_HEX.length - 1,
    Math.max(0, Math.floor(position * MAP_SCALE_HEX.length)),
  );
  return MAP_SCALE_HEX[index] as string;
}

export function fillForCell(
  cell: ObservatoryCell,
  cells: readonly ObservatoryCell[],
  metric: ObservatoryMetric,
): string {
  // pH uses fixed agronomic classes (Ideal/Moderado/Crítico); every other
  // metric keeps the relative five-step scale over the returned cells.
  if (metric === 'ph') {
    return hexForPhLevel(phLevelForValue(cell.averages.ph));
  }
  return colorForMetricValue(cell.averages[metric], cells, metric);
}

export type PhLevel = 'critical' | 'moderate' | 'ideal';

export interface PhLevelInfo {
  level: PhLevel;
  label: string;
  rangeLabel: string;
  hex: string;
}

/**
 * Fixed pH classes: Ideal 5,5–6,5; Moderado 5,0–5,4 or 6,6–7,0; Crítico
 * below 5,0 or above 7,0. Colors reuse scale tokens 1 (red), 3 (yellow)
 * and 5 (green) so the legend reads as one red→green progression.
 */
export const PH_LEVELS: readonly PhLevelInfo[] = [
  {
    level: 'critical',
    label: 'Crítico',
    rangeLabel: '< 5,0 ou > 7,0',
    hex: MAP_SCALE_HEX[0] as string,
  },
  {
    level: 'moderate',
    label: 'Moderado',
    rangeLabel: '5,0–5,4 ou 6,6–7,0',
    hex: MAP_SCALE_HEX[2] as string,
  },
  {
    level: 'ideal',
    label: 'Ideal',
    rangeLabel: '5,5–6,5',
    hex: MAP_SCALE_HEX[4] as string,
  },
];

export function phLevelForValue(value: number): PhLevel {
  if (!Number.isFinite(value)) {
    return 'moderate';
  }
  if (value >= 5.5 && value <= 6.5) {
    return 'ideal';
  }
  if (value >= 5 && value <= 7) {
    return 'moderate';
  }
  return 'critical';
}

export function hexForPhLevel(level: PhLevel): string {
  const info = PH_LEVELS.find((entry) => entry.level === level);
  return info?.hex ?? (MAP_SCALE_HEX[MIDDLE_SCALE_INDEX] as string);
}

export interface MetricBand {
  min: number;
  max: number;
  hex: string;
}

/**
 * The five relative bands behind `colorForMetricValue`, exposed so the
 * legend can label each color with the numeric range it represents. A
 * degenerate (single-value) range collapses to the one middle band the
 * polygons actually render with.
 */
export function metricBands(
  cells: readonly ObservatoryCell[],
  metric: ObservatoryMetric,
): MetricBand[] | null {
  const range = getMetricRange(cells, metric);
  if (range === null) {
    return null;
  }
  const span = range.max - range.min;
  if (span <= 0) {
    return [
      { min: range.min, max: range.max, hex: MAP_SCALE_HEX[MIDDLE_SCALE_INDEX] as string },
    ];
  }
  return MAP_SCALE_HEX.map((hex, index) => ({
    hex,
    min: range.min + (span * index) / MAP_SCALE_HEX.length,
    max: range.min + (span * (index + 1)) / MAP_SCALE_HEX.length,
  }));
}

export function cellFromLatLng(latitude: number, longitude: number): string {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error('Latitude inválida.');
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Longitude inválida.');
  }
  return latLngToCell(latitude, longitude, OBSERVATORY_RESOLUTION);
}

export interface FallbackCoordinates {
  latitude: number;
  longitude: number;
}

function validCoordinate(
  value: number | undefined,
  min: number,
  max: number,
): number | undefined {
  return value !== undefined && Number.isFinite(value) && value >= min && value <= max
    ? value
    : undefined;
}

function parseEnvCoordinate(
  value: string | undefined,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) return undefined;
  return validCoordinate(Number(value), min, max);
}

/**
 * Reads the map fallback from the public env vars
 * (`NEXT_PUBLIC_MAP_FALLBACK_LAT/LNG`, declared in `.env.example`). The
 * caller passes its env object (`process.env` in the browser bundle) so this
 * module stays free of Node globals and fully unit-testable. Missing or
 * invalid values fall back to Parauapebas-PA.
 */
export function parseFallbackCoordinates(
  env: Readonly<Record<string, string | undefined>>,
): FallbackCoordinates {
  return {
    latitude:
      parseEnvCoordinate(env.NEXT_PUBLIC_MAP_FALLBACK_LAT, -90, 90) ??
      DEFAULT_FALLBACK_LATITUDE,
    longitude:
      parseEnvCoordinate(env.NEXT_PUBLIC_MAP_FALLBACK_LNG, -180, 180) ??
      DEFAULT_FALLBACK_LONGITUDE,
  };
}

/**
 * Parauapebas-PA cell used when geolocation is denied, times out, or is
 * unavailable. Falls back to the constants above for any coordinate that is
 * missing or out of range.
 */
export function resolveFallbackCell(
  coordinates?: Partial<FallbackCoordinates>,
): string {
  const latitude =
    validCoordinate(coordinates?.latitude, -90, 90) ?? DEFAULT_FALLBACK_LATITUDE;
  const longitude =
    validCoordinate(coordinates?.longitude, -180, 180) ??
    DEFAULT_FALLBACK_LONGITUDE;
  return cellFromLatLng(latitude, longitude);
}

export function isValidObservatoryCell(h3Index: string): boolean {
  return isValidCell(h3Index) && getResolution(h3Index) === OBSERVATORY_RESOLUTION;
}

export function boundaryForCell(h3Index: string): [number, number][] {
  return cellToBoundary(h3Index);
}

export function centerForCell(h3Index: string): [number, number] {
  return cellToLatLng(h3Index);
}
