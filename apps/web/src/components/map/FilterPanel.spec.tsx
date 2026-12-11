import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ObservatoryFilters } from '../../lib/h3/observatory';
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
    const { onChange } = setup();

    fireEvent.change(screen.getByLabelText('Data inicial'), {
      target: { value: '2026-01-01' },
    });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: '2026-01-01' }),
    );

    fireEvent.change(screen.getByLabelText('Raio de busca'), {
      target: { value: '3' },
    });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ k: 3 }));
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
