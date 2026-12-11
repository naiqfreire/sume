import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Farmer } from '@/services/farmers';
import { FarmerList } from './FarmerList';

const maria: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

const jose: Farmer = {
  ...maria,
  id: '1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
  fullName: 'José Pereira',
  taxId: '12345678000190',
  contact: '(94) 98888-1111',
  propertyName: 'Fazenda Rio Verde',
};

describe('FarmerList', () => {
  it('shows a spinner while loading', () => {
    render(<FarmerList farmers={[]} status="loading" />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando produtores…');
    expect(screen.queryByLabelText(/Buscar/)).not.toBeInTheDocument();
  });

  it('shows the API error with a retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <FarmerList
        farmers={[]}
        status="error"
        error="Não foi possível carregar os produtores."
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os produtores.',
    );

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state with a create link', () => {
    render(<FarmerList farmers={[]} status="ready" />);

    expect(
      screen.getByText('Nenhum produtor cadastrado'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Cadastrar produtor' }),
    ).toHaveAttribute('href', '/produtores/novo');
  });

  it('renders one card per farmer', () => {
    render(<FarmerList farmers={[maria, jose]} status="ready" />);

    expect(
      screen.getByRole('heading', { name: 'Maria Silva' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'José Pereira' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Editar' })).toHaveLength(2);
  });

  it('filters the loaded list by name, ignoring case', async () => {
    const user = userEvent.setup();
    render(<FarmerList farmers={[maria, jose]} status="ready" />);

    await user.type(screen.getByLabelText(/Buscar/), 'maria');

    expect(screen.getByRole('heading', { name: 'Maria Silva' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'José Pereira' }),
    ).not.toBeInTheDocument();
  });

  it('matches an unaccented query against an accented name', async () => {
    const user = userEvent.setup();
    render(<FarmerList farmers={[maria, jose]} status="ready" />);

    await user.type(screen.getByLabelText(/Buscar/), 'jose');

    expect(
      screen.getByRole('heading', { name: 'José Pereira' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Maria Silva' }),
    ).not.toBeInTheDocument();
  });

  it('explains when the search has no match and recovers when cleared', async () => {
    const user = userEvent.setup();
    render(<FarmerList farmers={[maria, jose]} status="ready" />);

    const search = screen.getByLabelText(/Buscar/);
    await user.type(search, 'inexistente');

    expect(
      screen.getByText('Nenhum produtor encontrado para “inexistente”.'),
    ).toBeInTheDocument();

    await user.clear(search);
    expect(
      screen.getByRole('heading', { name: 'Maria Silva' }),
    ).toBeInTheDocument();
  });
});
