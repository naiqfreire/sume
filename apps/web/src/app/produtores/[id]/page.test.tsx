import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api-client';
import type { Farmer } from '@/services/farmers';
import EditFarmerPage from './page';

const farmer: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

vi.mock('@/lib/auth/session', () => ({
  RequireRole: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/services/farmers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/farmers')>();
  return {
    ...actual,
    farmersService: { get: vi.fn(), update: vi.fn(), create: vi.fn(), list: vi.fn() },
  };
});

const { farmersService } = await import('@/services/farmers');
const getMock = vi.mocked(farmersService.get);

describe('EditFarmerPage', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('loads the farmer and pre-fills the edit form', async () => {
    getMock.mockResolvedValue(farmer);

    render(<EditFarmerPage />);

    expect(
      await screen.findByLabelText(/Nome completo/),
    ).toHaveValue('Maria Silva');
    expect(screen.getByLabelText(/CPF ou CNPJ/)).toHaveValue('123.456.789-01');
    expect(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    ).toBeInTheDocument();
    expect(getMock).toHaveBeenCalledWith(farmer.id);
  });

  it('shows the pt-BR not-found state for a 404', async () => {
    getMock.mockRejectedValue(new ApiError(404, 'Farmer not found'));

    render(<EditFarmerPage />);

    expect(
      await screen.findByText('Produtor não encontrado'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Voltar para a lista' }),
    ).toHaveAttribute('href', '/produtores');
  });
});
