import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  ObservatoryFilters,
  ObservatoryMetric,
} from '../../lib/h3/observatory';
import { FilterPanel } from './FilterPanel';

afterEach(() => cleanup());

const CELL = latLngToCell(-6.0678, -49.9022, 7);

const setup = (filters: ObservatoryFilters = {}, open = true) => {
  const onChange = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <FilterPanel
      filters={filters}
      onChange={onChange}
      open={open}
      onOpenChange={onOpenChange}
    />,
  );
  return { onChange, onOpenChange };
};

describe('FilterPanel', () => {
  it('renders pH, date and ring fields with pt-BR labels', () => {
    setup();

    expect(screen.getByLabelText('pH mínimo')).toBeTruthy();
    expect(screen.getByLabelText('pH máximo')).toBeTruthy();
    expect(screen.getByLabelText('Data inicial')).toBeTruthy();
    expect(screen.getByLabelText('Data final')).toBeTruthy();
    expect(screen.getByLabelText('Raio de busca')).toBeTruthy();
  });

  it('emits parsed filters, accepting a comma decimal separator', () => {
    const { onChange } = setup();

    fireEvent.change(screen.getByLabelText('pH mínimo'), {
      target: { value: '5,5' },
    });

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ phMin: 5.5 }));
  });

  it('emits date bounds and the ring size', () => {
    const { onChange } = setup({ h3: CELL, k: 2 });

    fireEvent.change(screen.getByLabelText('Data inicial'), {
      target: { value: '2026-01-01' },
    });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: '2026-01-01' }),
    );

    fireEvent.change(screen.getByLabelText('Raio de busca'), {
      target: { value: '3' },
    });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ k: 3, h3: CELL }),
    );
  });

  it('disables the ring select until a near-me cell is set', () => {
    setup();

    expect(screen.getByLabelText('Raio de busca')).toBeDisabled();
  });

  it('enables the ring select once a near-me cell is set', () => {
    setup({ h3: CELL, k: 2 });

    expect(screen.getByLabelText('Raio de busca')).not.toBeDisabled();
  });

  it('syncs the draft when filters change outside the panel', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <FilterPanel
        filters={{ h3: CELL, k: 2 }}
        onChange={onChange}
        open
        onOpenChange={vi.fn()}
      />,
    );

    rerender(
      <FilterPanel
        filters={{ h3: CELL, k: 0, phMin: 5 }}
        onChange={onChange}
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Raio de busca')).toHaveValue('0');
    expect(screen.getByLabelText('pH mínimo')).toHaveValue('5');
  });

  it('renders the Indicador select inside the panel', () => {
    const onMetricChange = vi.fn<(metric: ObservatoryMetric) => void>();
    render(
      <FilterPanel
        filters={{}}
        onChange={vi.fn()}
        open
        onOpenChange={vi.fn()}
        metric="ph"
        onMetricChange={onMetricChange}
      />,
    );

    fireEvent.change(screen.getByLabelText('Indicador'), {
      target: { value: 'calcium' },
    });

    expect(onMetricChange).toHaveBeenCalledWith('calcium');
  });

  it('shows the trigger at every breakpoint and toggles the panel', () => {
    const { onOpenChange } = setup({}, true);

    const trigger = screen.getByRole('button', { name: 'Filtros' });
    expect(trigger.className).not.toContain('md:hidden');

    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('hides the panel at every breakpoint while closed', () => {
    const { container } = render(
      <FilterPanel
        filters={{}}
        onChange={vi.fn()}
        open={false}
        onOpenChange={vi.fn()}
      />,
    );

    const form = container.querySelector('form');
    expect(form?.className).toContain('hidden');
    expect(form?.className).not.toContain('md:block');
    expect(form?.className).not.toContain('md:static');
  });

  it('expands in flow when open instead of overlaying the map', () => {
    const { container } = render(
      <FilterPanel
        filters={{}}
        onChange={vi.fn()}
        open
        onOpenChange={vi.fn()}
      />,
    );

    const form = container.querySelector('form');
    expect(form?.className).toContain('static');
    expect(form?.className).toContain('basis-full');
    expect(form?.className).not.toContain('fixed');
    expect(form?.className).not.toContain('inset-x-0');
    expect(form?.className).not.toContain('bottom-0');
    expect(form?.className).not.toContain('z-40');
    expect(screen.queryByRole('button', { name: 'Fechar filtros' })).toBeNull();
  });

  it('preserves the near-me cell when other filters change', () => {
    const { onChange } = setup({ h3: CELL, k: 2 });

    fireEvent.change(screen.getByLabelText('pH máximo'), {
      target: { value: '7' },
    });

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ h3: CELL, k: 2, phMax: 7 }),
    );
  });

  it('blocks an invalid pH range with a pt-BR error and emits nothing', () => {
    const { onChange } = setup({ phMax: 6 });

    fireEvent.change(screen.getByLabelText('pH mínimo'), {
      target: { value: '9' },
    });

    expect(screen.getByRole('alert').textContent).toContain(
      'pH mínimo não pode ser maior que o pH máximo',
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('blocks an inverted date range with a pt-BR error', () => {
    const { onChange } = setup({ to: '2026-01-01' });

    fireEvent.change(screen.getByLabelText('Data inicial'), {
      target: { value: '2026-12-31' },
    });

    expect(screen.getByRole('alert').textContent).toContain('data inicial');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clears the panel filters keeping the near-me cell', () => {
    const { onChange } = setup({ h3: CELL, k: 3, phMin: 5, from: '2026-01-01' });

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const emitted = onChange.mock.calls[0][0] as ObservatoryFilters;
    expect(emitted.h3).toBe(CELL);
    expect(emitted.k).toBe(2);
    expect(emitted.phMin).toBeUndefined();
    expect(emitted.from).toBeUndefined();
  });

  it('resets the indicator to pH when clearing filters', () => {
    const onMetricChange = vi.fn<(metric: ObservatoryMetric) => void>();
    render(
      <FilterPanel
        filters={{ phMin: 5 }}
        onChange={vi.fn()}
        open
        onOpenChange={vi.fn()}
        metric="calcium"
        onMetricChange={onMetricChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(onMetricChange).toHaveBeenCalledWith('ph');
  });

  it('opens and closes the mobile sheet through the trigger', () => {
    const { onOpenChange } = setup({}, false);

    const trigger = screen.getByRole('button', { name: 'Filtros' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it('closes the sheet from the close button', () => {
    const { onOpenChange } = setup({}, true);

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
