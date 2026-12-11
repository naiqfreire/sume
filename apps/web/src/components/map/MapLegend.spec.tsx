import { cleanup, render, screen } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import { afterEach, describe, expect, it } from 'vitest';
import type { ObservatoryCell } from '../../lib/h3/observatory';
import { MapLegend } from './MapLegend';

afterEach(() => cleanup());

const CELL = latLngToCell(-6.0678, -49.9022, 7);

const cell = (ph: number): ObservatoryCell => ({
  h3Index: CELL,
  sampleCount: 2,
  averages: { ph, aluminum: 1, calcium: 2, magnesium: 3, potassium: 4, phosphorus: 5 },
});

describe('MapLegend', () => {
  it('renders the five scale colors with the metric name and range', () => {
    const { container } = render(<MapLegend metric="ph" cells={[cell(4), cell(9)]} />);

    expect(screen.getByText('Legenda — pH')).toBeTruthy();
    expect(screen.getByText('4,00')).toBeTruthy();
    expect(screen.getByText('9,00')).toBeTruthy();
    expect(container.querySelectorAll('[data-scale-swatch]')).toHaveLength(5);
    expect(
      container.querySelector('[data-scale-swatch="0"]')?.getAttribute('style'),
    ).toContain('var(--map-scale-1)');
    expect(
      container.querySelector('[data-scale-swatch="4"]')?.getAttribute('style'),
    ).toContain('var(--map-scale-5)');
  });

  it('uses the selected metric label', () => {
    render(<MapLegend metric="aluminum" cells={[cell(4), cell(9)]} />);

    expect(screen.getByText('Legenda — Alumínio')).toBeTruthy();
  });

  it('renders nothing when there are no cells', () => {
    const { container } = render(<MapLegend metric="ph" cells={[]} />);

    expect(container.firstChild).toBeNull();
  });
});
