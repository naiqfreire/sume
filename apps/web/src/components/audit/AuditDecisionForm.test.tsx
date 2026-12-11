import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api-client';
import { samplesService } from '@/services/samples';
import type { AuditSample } from '@/services/samples';
import { AuditDecisionForm } from './AuditDecisionForm';

vi.mock('@/services/samples', () => ({
  samplesService: {
    listByStatus: vi.fn(),
    getById: vi.fn(),
    audit: vi.fn(),
  },
}));

const audit = vi.mocked(samplesService.audit);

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

beforeEach(() => {
  audit.mockReset();
});

describe('AuditDecisionForm', () => {
  it('asks for confirmation before sending the decision', async () => {
    const user = userEvent.setup();
    const onDecided = vi.fn();
    audit.mockResolvedValue({ ...SAMPLE, status: 'APPROVED' });

    render(<AuditDecisionForm sample={SAMPLE} onDecided={onDecided} />);

    await user.click(screen.getByRole('button', { name: 'Aprovar' }));

    expect(
      screen.getByRole('group', { name: 'Confirmar aprovação' }),
    ).toBeInTheDocument();
    expect(audit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));

    await waitFor(() => expect(audit).toHaveBeenCalledTimes(1));
    expect(audit).toHaveBeenCalledWith('sample-1', 'APPROVED', undefined);
    await waitFor(() =>
      expect(onDecided).toHaveBeenCalledWith({
        ...SAMPLE,
        status: 'APPROVED',
      }),
    );
  });

  it('sends the trimmed note with the rejection', async () => {
    const user = userEvent.setup();
    audit.mockResolvedValue({ ...SAMPLE, status: 'REJECTED' });

    render(<AuditDecisionForm sample={SAMPLE} />);

    await user.type(
      screen.getByLabelText('Observação (opcional)'),
      '  pH fora da faixa  ',
    );
    await user.click(screen.getByRole('button', { name: 'Rejeitar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar rejeição' }));

    await waitFor(() =>
      expect(audit).toHaveBeenCalledWith(
        'sample-1',
        'REJECTED',
        'pH fora da faixa',
      ),
    );
  });

  it('cancels the confirmation with Escape and sends nothing', async () => {
    const user = userEvent.setup();
    audit.mockResolvedValue({ ...SAMPLE, status: 'APPROVED' });

    render(<AuditDecisionForm sample={SAMPLE} />);

    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('button', { name: 'Confirmar aprovação' }),
    ).not.toBeInTheDocument();
    expect(audit).not.toHaveBeenCalled();
  });

  it('blocks notes longer than the API limit', async () => {
    const user = userEvent.setup();
    render(<AuditDecisionForm sample={SAMPLE} />);

    fireEvent.change(screen.getByLabelText('Observação (opcional)'), {
      target: { value: 'x'.repeat(1001) },
    });
    await user.click(screen.getByRole('button', { name: 'Aprovar' }));

    expect(
      screen.getByText('A observação deve ter no máximo 1000 caracteres.'),
    ).toBeInTheDocument();
    expect(audit).not.toHaveBeenCalled();
  });

  it('explains the 409 conflict and asks the screen to refresh', async () => {
    const user = userEvent.setup();
    const onConflict = vi.fn();
    audit.mockRejectedValue(
      new ApiError(409, 'Conflito ao salvar. Verifique os dados.'),
    );

    render(
      <AuditDecisionForm
        sample={SAMPLE}
        onDecided={vi.fn()}
        onConflict={onConflict}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));

    await waitFor(() => expect(onConflict).toHaveBeenCalledTimes(1));
    expect(
      screen.getByText('Esta amostra já foi revisada por outro usuário.'),
    ).toBeInTheDocument();
  });

  it('shows the API error message when the request fails', async () => {
    const user = userEvent.setup();
    audit.mockRejectedValue(new ApiError(500, 'Erro no servidor.'));

    render(<AuditDecisionForm sample={SAMPLE} />);

    await user.click(screen.getByRole('button', { name: 'Aprovar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar aprovação' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Erro no servidor.',
    );
  });

  it('hides the decision actions after the sample is reviewed', () => {
    render(<AuditDecisionForm sample={{ ...SAMPLE, status: 'APPROVED' }} />);

    expect(
      screen.queryByRole('button', { name: 'Aprovar' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('Esta amostra já foi revisada e não aceita nova decisão.'),
    ).toBeInTheDocument();
  });
});
