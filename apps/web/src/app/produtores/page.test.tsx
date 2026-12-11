import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Farmer } from '@/services/farmers';
import FarmersPage from './page';

vi.mock('@/lib/auth/session', () => ({
  RequireRole: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/services/farmers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/farmers')>();
  return {
    ...actual,
    farmersService: { list: vi.fn() },
  };
});

const { farmersService } = await import('@/services/farmers');
const listMock = vi.mocked(farmersService.list);

const maria: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

describe('FarmersPage', () => {
  beforeEach(() => {
    listMock.mockReset();
  });

  it('loads the farmers from the API and renders them', async () => {
    listMock.mockResolvedValue([maria]);

    render(<FarmersPage />);

    expect(
      await screen.findByRole('heading', { name: 'Maria Silva' }),
    ).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('link', { name: 'Novo produtor' }),
    ).toHaveAttribute('href', '/produtores/novo');
  });

  it('shows the load error and refetches on retry', async () => {
    listMock
      .mockRejectedValueOnce(new Error('falha de rede'))
      .mockResolvedValueOnce([maria]);

    const user = userEvent.setup();
    render(<FarmersPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os produtores. Tente novamente.',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(
      await screen.findByRole('heading', { name: 'Maria Silva' }),
    ).toBeInTheDocument();
    expect(listMock).toHaveBeenCalledTimes(2);
  });
});
