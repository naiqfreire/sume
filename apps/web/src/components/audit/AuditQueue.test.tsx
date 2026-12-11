import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api-client';
import { samplesService } from '@/services/samples';
import type { AuditSample } from '@/services/samples';
import { AuditQueue } from './AuditQueue';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
}));

vi.mock('@/services/samples', () => ({
  SAMPLES_PAGE_LIMIT: 100,
  samplesService: {
    listByStatus: vi.fn(),
    getById: vi.fn(),
    audit: vi.fn(),
  },
}));

const listByStatus = vi.mocked(samplesService.listByStatus);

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
  listByStatus.mockReset();
  replace.mockReset();
});

describe('AuditQueue', () => {
  it('loads pending samples by default and links each row to the review', async () => {
    listByStatus.mockResolvedValue([sample()]);

    render(<AuditQueue />);

    expect(
      await screen.findByRole('heading', { name: 'Auditoria' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(listByStatus).toHaveBeenCalledWith('PENDING_VALIDATION'),
    );

    const link = await screen.findByRole('link', { name: /amostra/i });
    expect(link).toHaveAttribute('href', '/audit/sample-1');

    const row = within(await screen.findByRole('listitem'));
    expect(row.getByText('Pendente')).toBeInTheDocument();
    expect(row.getByText('10/12/2026 às 14:30')).toBeInTheDocument();
  });

  it('requeries when the status filter changes', async () => {
    const user = userEvent.setup();
    listByStatus
      .mockResolvedValueOnce([sample()])
      .mockResolvedValueOnce([sample({ status: 'APPROVED' })]);

    render(<AuditQueue />);
    await screen.findByRole('link', { name: /amostra/i });

    await user.selectOptions(screen.getByLabelText('Status'), 'APPROVED');

    await waitFor(() =>
      expect(listByStatus).toHaveBeenLastCalledWith('APPROVED'),
    );
    expect(await screen.findByText('Aprovada', { selector: 'span' })).toBeInTheDocument();
  });

  it('shows the empty state for the selected status', async () => {
    listByStatus.mockResolvedValue([]);

    render(<AuditQueue />);

    expect(
      await screen.findByText('Nenhuma amostra pendente'),
    ).toBeInTheDocument();
  });

  it('falls back to the unauthorized view on 403', async () => {
    listByStatus.mockRejectedValue(
      new ApiError(403, 'Você não tem permissão para esta ação.'),
    );

    render(<AuditQueue />);

    expect(
      await screen.findByText('Acesso não autorizado'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /amostra/i })).not.toBeInTheDocument();
  });

  it('offers a retry after a failure', async () => {
    const user = userEvent.setup();
    listByStatus
      .mockRejectedValueOnce(new ApiError(500, 'Erro no servidor.'))
      .mockResolvedValueOnce([sample()]);

    render(<AuditQueue />);

    expect(await screen.findByText('Erro no servidor.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByRole('link', { name: /amostra/i })).toBeInTheDocument();
    expect(listByStatus).toHaveBeenCalledTimes(2);
  });

  it('shows the approval feedback and clears the feedback param', async () => {
    listByStatus.mockResolvedValue([]);

    render(<AuditQueue feedback="approved" />);

    expect(
      await screen.findByText('Amostra aprovada com sucesso.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/audit'));
  });

  it('floats the approval feedback and dismisses it after two seconds', async () => {
    vi.useFakeTimers();
    try {
      listByStatus.mockResolvedValue([]);

      render(<AuditQueue feedback="approved" />);

      const feedback = screen.getByText('Amostra aprovada com sucesso.')
        .parentElement as HTMLElement;
      expect(feedback.className).toContain('fixed');
      expect(feedback.className).toContain('z-50');
      expect(feedback.className).toContain('pointer-events-none');
      // Solid white box with black text (never the translucent tint); the
      // status color lives on the icon only.
      expect(feedback.className).toContain('bg-white');
      expect(feedback.className).toContain('text-black');
      expect(feedback.className).not.toContain('bg-success/10');
      expect(feedback.className).not.toContain('text-success');
      expect(feedback.querySelector('svg')?.getAttribute('class')).toContain(
        'text-success',
      );

      act(() => {
        vi.advanceTimersByTime(1999);
      });
      expect(
        screen.getByText('Amostra aprovada com sucesso.'),
      ).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(
        screen.queryByText('Amostra aprovada com sucesso.'),
      ).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the rejection feedback and clears the feedback param', async () => {
    listByStatus.mockResolvedValue([]);

    render(<AuditQueue feedback="rejected" />);

    const message = await screen.findByText('Amostra rejeitada.');
    expect(message).toBeInTheDocument();
    const feedback = message.parentElement as HTMLElement;
    expect(feedback.className).toContain('bg-white');
    expect(feedback.className).toContain('text-black');
    expect(feedback.className).not.toContain('bg-danger/10');
    expect(feedback.querySelector('svg')?.getAttribute('class')).toContain(
      'text-danger',
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/audit'));
  });

  it('warns when the API page window filled up', async () => {
    listByStatus.mockResolvedValue(
      Array.from({ length: 100 }, (_, index) =>
        sample({ id: `sample-${index}` }),
      ),
    );

    render(<AuditQueue />);

    expect(
      await screen.findByText(
        'Mostrando as 100 amostras mais antigas deste status.',
      ),
    ).toBeInTheDocument();
  });
});
