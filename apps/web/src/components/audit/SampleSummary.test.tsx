import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AuditSample } from '@/services/samples';
import { SampleSummary } from './SampleSummary';

const SAMPLE: AuditSample = {
  id: 'sample-1',
  clientSampleId: 'c1b1f9cb-0000-4000-8000-000000000001',
  ph: 5.4,
  aluminum: 1.2,
  calcium: 3.1,
  magnesium: 0.9,
  potassium: 0.4,
  phosphorus: 12.5,
  latitude: -6.0674,
  longitude: -49.9021,
  h3Index: '87a8c1a0dffffff',
  status: 'PENDING_VALIDATION',
  collectedAt: '2026-12-10T17:30:00.000Z',
  reviewedAt: null,
  reviewerNote: null,
  createdAt: '2026-12-10T18:00:00.000Z',
  updatedAt: '2026-12-10T18:00:00.000Z',
};

describe('SampleSummary', () => {
  it('shows the six metrics with pt-BR formatting', () => {
    render(<SampleSummary sample={SAMPLE} />);

    expect(screen.getByText('pH')).toBeInTheDocument();
    expect(screen.getByText('5,4')).toBeInTheDocument();
    expect(screen.getByText('Alumínio (Al)')).toBeInTheDocument();
    expect(screen.getByText('1,2')).toBeInTheDocument();
    expect(screen.getByText('Fósforo (P)')).toBeInTheDocument();
    expect(screen.getByText('12,5')).toBeInTheDocument();
  });

  it('shows the location and collection date instead of the H3 cell', () => {
    render(<SampleSummary sample={SAMPLE} />);

    expect(screen.getByText('Localização')).toBeInTheDocument();
    expect(screen.getByText('-6,0674, -49,9021')).toBeInTheDocument();
    expect(screen.queryByText('87a8c1a0dffffff')).not.toBeInTheDocument();
    expect(screen.getByText('10/12/2026 às 14:30')).toBeInTheDocument();
  });

  it('shows the reviewer note and review date when the sample is reviewed', () => {
    render(
      <SampleSummary
        sample={{
          ...SAMPLE,
          status: 'REJECTED',
          reviewedAt: '2026-12-11T12:00:00.000Z',
          reviewerNote: 'pH fora da faixa da cultura.',
        }}
      />,
    );

    expect(
      screen.getByText('pH fora da faixa da cultura.'),
    ).toBeInTheDocument();
    expect(screen.getByText('11/12/2026 às 09:00')).toBeInTheDocument();
  });

  it('hides the review block while the sample is pending', () => {
    render(<SampleSummary sample={SAMPLE} />);

    expect(screen.queryByText('Nota da revisão')).not.toBeInTheDocument();
  });
});
