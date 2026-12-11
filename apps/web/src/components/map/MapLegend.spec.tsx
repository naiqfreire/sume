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
  it('shows the fixed pH levels with their ranges', () => {
    const { container } = render(
      <MapLegend metric="ph" cells={[cell(4), cell(9)]} />,
    );

    expect(screen.getByText('Nível de pH / Acidez')).toBeTruthy();
    expect(screen.getByText(/Crítico/)).toBeTruthy();
    expect(screen.getByText(/Moderado/)).toBeTruthy();
    expect(screen.getByText(/Ideal/)).toBeTruthy();
    expect(screen.getByText(/5,0–5,4/)).toBeTruthy();
    expect(screen.getByText(/5,5–6,5/)).toBeTruthy();
    expect(container.querySelectorAll('[data-scale-swatch]')).toHaveLength(3);
  });

  it('labels each relative band with its numeric range', () => {
    const { container } = render(
      <MapLegend metric="calcium" cells={[cell(4), cell(9)]} />,
    );

    expect(screen.getByText('Legenda — Cálcio')).toBeTruthy();
    // calcium averages are 2 in both cells: one degenerate band.
    expect(screen.getByText('2,00')).toBeTruthy();
    expect(container.querySelectorAll('[data-scale-swatch]')).toHaveLength(1);
  });

  it('renders five labeled bands for a spread metric', () => {
    const spread: ObservatoryCell[] = [4, 9].map((phosphorus) => ({
      ...cell(6),
      averages: {
        ph: 6,
        aluminum: 1,
        calcium: 2,
        magnesium: 3,
        potassium: 4,
        phosphorus,
      },
    }));
    const { container } = render(
      <MapLegend metric="phosphorus" cells={spread} />,
    );

    expect(screen.getByText('Legenda — Fósforo')).toBeTruthy();
    expect(screen.getByText('4,00 – 5,00')).toBeTruthy();
    expect(screen.getByText('8,00 – 9,00')).toBeTruthy();
    expect(container.querySelectorAll('[data-scale-swatch]')).toHaveLength(5);
  });

  it('renders nothing when there are no cells', () => {
    const { container } = render(<MapLegend metric="ph" cells={[]} />);

    expect(container.firstChild).toBeNull();
  });
});
