import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Farmer } from '@/services/farmers';
import { FarmerCard } from './FarmerCard';

const farmer: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

describe('FarmerCard', () => {
  it('shows the farmer data with a masked tax ID', () => {
    render(<FarmerCard farmer={farmer} />);

    expect(
      screen.getByRole('heading', { name: 'Maria Silva' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sítio Boa Vista')).toBeInTheDocument();
    expect(screen.getByText('123.456.789-01')).toBeInTheDocument();
    expect(screen.getByText('(94) 99999-0000')).toBeInTheDocument();
  });

  it('links to the edit route of that farmer', () => {
    render(<FarmerCard farmer={farmer} />);

    expect(screen.getByRole('link', { name: /Editar/ })).toHaveAttribute(
      'href',
      `/produtores/${farmer.id}`,
    );
  });
});
