import {
  METRIC_LABELS,
  PH_LEVELS,
  getMetricRange,
  metricBands,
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

interface LegendChipProps {
  index: number;
  hex: string;
  label: string;
}

function LegendChip({ index, hex, label }: LegendChipProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-card border border-default px-2 py-1 text-xs text-text">
      <span
        data-scale-swatch={index}
        aria-hidden="true"
        className="h-3 w-3 shrink-0 rounded-sm"
        style={{ backgroundColor: hex }}
      />
      {label}
    </span>
  );
}

/**
 * Legend for the selected metric. For pH it shows the fixed acidity levels
 * (Crítico / Moderado / Ideal) with their ranges — the same classes the
 * polygons are filled with. For every other metric it labels each of the
 * five relative color bands with the numeric range it represents, so each
 * color on the map has a stated meaning. Renders nothing when the API
 * returned no cells (the screen shows its empty state instead).
 */
export function MapLegend({ metric, cells }: MapLegendProps) {
  if (cells.length === 0) {
    return null;
  }

  if (metric === 'ph') {
    const ariaLabel = `Nível de pH / Acidez: ${PH_LEVELS.map(
      (info) => `${info.label.toLowerCase()} ${info.rangeLabel}`,
    ).join('; ')}`;
    return (
      <div
        className="rounded-card border border-default bg-surface px-4 py-3"
        role="img"
        aria-label={ariaLabel}
      >
        <p className="text-sm font-semibold text-text">Nível de pH / Acidez</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PH_LEVELS.map((info, index) => (
            <LegendChip
              key={info.level}
              index={index}
              hex={info.hex}
              label={`${info.label} · ${info.rangeLabel}`}
            />
          ))}
        </div>
      </div>
    );
  }

  const bands = metricBands(cells, metric);
  const range = getMetricRange(cells, metric);
  if (bands === null || range === null) {
    return null;
  }

  const label = METRIC_LABELS[metric];
  const ariaLabel = `Legenda de ${label}: de ${formatMetricValue(range.min)} a ${formatMetricValue(range.max)}`;

  return (
    <div
      className="rounded-card border border-default bg-surface px-4 py-3"
      role="img"
      aria-label={ariaLabel}
    >
      <p className="text-sm font-semibold text-text">Legenda — {label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {bands.map((band, index) => (
          <LegendChip
            key={band.hex}
            index={index}
            hex={band.hex}
            label={
              band.min === band.max
                ? formatMetricValue(band.min)
                : `${formatMetricValue(band.min)} – ${formatMetricValue(band.max)}`
            }
          />
        ))}
      </div>
    </div>
  );
}
