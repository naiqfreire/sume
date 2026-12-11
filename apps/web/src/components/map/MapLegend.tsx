import {
  METRIC_LABELS,
  MAP_SCALE_TOKENS,
  getMetricRange,
  type ObservatoryCell,
  type ObservatoryMetric,
} from '../../lib/h3/observatory';

export interface MapLegendProps {
  metric: ObservatoryMetric;
  cells: readonly ObservatoryCell[];
}

function formatMetricValue(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

/**
 * Five-step color legend for the selected metric, using the same
 * `--map-scale-*` tokens as the H3 polygons. Renders nothing when the API
 * returned no cells (the screen shows its empty state instead).
 */
export function MapLegend({ metric, cells }: MapLegendProps) {
  const range = getMetricRange(cells, metric);
  if (range === null) {
    return null;
  }

  const label = METRIC_LABELS[metric];
  const minLabel = formatMetricValue(range.min);
  const maxLabel = formatMetricValue(range.max);

  return (
    <div
      className="rounded-card border border-default bg-surface px-4 py-3"
      role="img"
      aria-label={`Legenda de ${label}: de ${minLabel} a ${maxLabel}`}
    >
      <p className="text-sm font-semibold text-text">Legenda — {label}</p>
      <div className="mt-2 flex overflow-hidden rounded-card" aria-hidden="true">
        {MAP_SCALE_TOKENS.map((token, index) => (
          <span
            key={token}
            data-scale-swatch={index}
            className="h-3 flex-1"
            style={{ backgroundColor: `var(${token})` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
    </div>
  );
}
