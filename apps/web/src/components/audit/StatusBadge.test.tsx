import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('renders the pt-BR label of a pending sample with the warning tone', () => {
    render(<StatusBadge status="PENDING_VALIDATION" />);

    const badge = screen.getByText('Pendente');
    expect(badge).toHaveClass('text-warning');
  });

  it('uses the success tone for approved samples', () => {
    render(<StatusBadge status="APPROVED" />);

    expect(screen.getByText('Aprovada')).toHaveClass('text-success');
  });

  it('uses the danger tone for rejected samples', () => {
    render(<StatusBadge status="REJECTED" />);

    expect(screen.getByText('Rejeitada')).toHaveClass('text-danger');
  });
});
