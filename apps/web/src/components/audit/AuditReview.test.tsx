import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api-client';
import { samplesService } from '@/services/samples';
import type { AuditSample } from '@/services/samples';
import { AuditReview } from './AuditReview';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
}));

vi.mock('@/services/samples', () => ({
  SAMPLES_PAGE_LIMIT: 100,
  samplesService: {
    listByStatus: vi.fn(),
    getById: vi.fn(),
    audit: vi.fn(),
  },
}));

const getById = vi.mocked(samplesService.getById);
const audit = vi.mocked(samplesService.audit);

function sample(overrides: Partial<AuditSample> = {}): AuditSample {
  return {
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
    ...overrides,
  };
}

beforeEach(() => {
  getById.mockReset();
  audit.mockReset();
  push.mockReset();
});

describe('AuditReview', () => {
  it('loads the sample and offers the decision for a pending row', async () => {
    getById.mockResolvedValue(sample());

    render(<AuditReview sampleId="sample-1" />);

    expect(getById).toHaveBeenCalledWith('sample-1');
    expect(
      await screen.findByRole('heading', { name: 'Revisão da amostra' }),
    ).toBeInTheDocument();
    expect(screen.getByText('-6,0674, -49,9021')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /voltar/i })).toHaveAttribute(
      'href',
      '/audit',
    );
  });

  it('reports a sample that fell outside the page window', async () => {
    getById.mockResolvedValue(null);

    render(<AuditReview sampleId="missing" />);

    expect(
      await screen.findByText('Amostra não encontrada'),
    ).toBeInTheDocument();
  });

  it('falls back to the unauthorized view on 403', async () => {
    getById.mockRejectedValue(new ApiError(403, 'Sem permissão.'));

    render(<AuditReview sampleId="sample-1" />);

    expect(
      await screen.findByText('Acesso não autorizado'),
    ).toBeInTheDocument();
  });

  it('hides the decision actions for an already reviewed sample', async () => {
    getById.mockResolvedValue(sample({ status: 'APPROVED' }));

    render(<AuditReview sampleId="sample-1" />);

    expect(
      await screen.findByText(
        'Esta amostra já foi revisada e não aceita nova decisão.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aprovar' }),
    ).not.toBeInTheDocument();
  });

  it('refreshes the row and explains the 409 conflict', async () => {
    const user = userEvent.setup();
    getById
      .mockResolvedValueOnce(sample())
      .mockResolvedValueOnce(
        sample({ status: 'APPROVED', reviewedAt: '2026-12-11T12:00:00.000Z' }),
      );
    audit.mockRejectedValue(
      new ApiError(409, 'Conflito ao salvar. Verifique os dados.'),
    );

    render(<AuditReview sampleId="sample-1" />);

    await user.click(await screen.findByRole('button', { name: 'Aprovar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));

    await waitFor(() => expect(getById).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByText(
        'Esta amostra já foi revisada. A fila foi atualizada com o status atual.',
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Esta amostra já foi revisada e não aceita nova decisão.',
      ),
    ).toBeInTheDocument();
  });

  it('returns to the audit list with feedback after approval', async () => {
    const user = userEvent.setup();
    getById.mockResolvedValue(sample());
    audit.mockResolvedValue(sample({ status: 'APPROVED' }));

    render(<AuditReview sampleId="sample-1" />);

    await user.click(await screen.findByRole('button', { name: 'Aprovar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/audit?feedback=approved'),
    );
  });

  it('returns to the audit list with feedback after rejection', async () => {
    const user = userEvent.setup();
    getById.mockResolvedValue(sample());
    audit.mockResolvedValue(sample({ status: 'REJECTED' }));

    render(<AuditReview sampleId="sample-1" />);

    await user.click(await screen.findByRole('button', { name: 'Rejeitar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar rejeição' }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/audit?feedback=rejected'),
    );
  });
});
