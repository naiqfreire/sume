import { useId } from 'react';
import {
  METRIC_LABELS,
  METRICS,
  type ObservatoryMetric,
} from '../../lib/h3/observatory';

export interface MetricSelectorProps {
  value: ObservatoryMetric;
  onChange: (metric: ObservatoryMetric) => void;
  disabled?: boolean;
}

function isObservatoryMetric(value: string): value is ObservatoryMetric {
  return (METRICS as readonly string[]).includes(value);
}

/**
 * Metric picker for the map coloring. The metric is purely visual — it is
 * never sent to the observatory API, so switching it recolors the cells
 * without a new request.
 */
export function MetricSelector({ value, onChange, disabled = false }: MetricSelectorProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">
        Indicador
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          if (isObservatoryMetric(event.target.value)) {
            onChange(event.target.value);
          }
        }}
        className="h-12 w-full rounded-card border border-default bg-surface px-3 text-base text-text disabled:cursor-not-allowed disabled:opacity-60"
      >
        {METRICS.map((metric) => (
          <option key={metric} value={metric}>
            {METRIC_LABELS[metric]}
          </option>
        ))}
      </select>
    </div>
  );
}
