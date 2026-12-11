import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { METRIC_LABELS, METRICS } from '../../lib/h3/observatory';
import { MetricSelector } from './MetricSelector';

afterEach(() => cleanup());

describe('MetricSelector', () => {
  it('lists every metric with its pt-BR label and defaults to pH', () => {
    render(<MetricSelector value="ph" onChange={() => undefined} />);

    const select = screen.getByLabelText('Indicador') as HTMLSelectElement;
    expect(select.value).toBe('ph');
    const labels = [...select.options].map((option) => option.textContent);
    expect(labels).toEqual(METRICS.map((metric) => METRIC_LABELS[metric]));
  });

  it('notifies the selected metric', () => {
    const onChange = vi.fn();
    render(<MetricSelector value="ph" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Indicador'), {
      target: { value: 'phosphorus' },
    });

    expect(onChange).toHaveBeenCalledWith('phosphorus');
  });

  it('honours the disabled state', () => {
    render(<MetricSelector value="calcium" onChange={() => undefined} disabled />);

    expect((screen.getByLabelText('Indicador') as HTMLSelectElement).disabled).toBe(true);
  });
});
