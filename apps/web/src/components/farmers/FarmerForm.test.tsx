import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api-client';
import type { Farmer } from '@/services/farmers';
import { FarmerForm } from './FarmerForm';

const savedFarmer: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

const validValues = {
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

async function fillValidForm() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Nome completo/), validValues.fullName);
  await user.type(screen.getByLabelText(/CPF ou CNPJ/), validValues.taxId);
  await user.type(screen.getByLabelText(/Contato/), validValues.contact);
  await user.type(
    screen.getByLabelText(/Nome da propriedade/),
    validValues.propertyName,
  );
  return user;
}

describe('FarmerForm', () => {
  it('renders the pt-BR labels and an empty create form', () => {
    render(<FarmerForm submit={vi.fn()} onSaved={vi.fn()} />);

    expect(screen.getByLabelText(/Nome completo/)).toHaveValue('');
    expect(screen.getByLabelText(/CPF ou CNPJ/)).toHaveValue('');
    expect(screen.getByLabelText(/Contato/)).toHaveValue('');
    expect(screen.getByLabelText(/Nome da propriedade/)).toHaveValue('');
    expect(
      screen.getByRole('button', { name: 'Salvar produtor' }),
    ).toBeInTheDocument();
  });

  it('masks the tax ID while the user types', async () => {
    const user = userEvent.setup();
    render(<FarmerForm submit={vi.fn()} onSaved={vi.fn()} />);

    const taxId = screen.getByLabelText(/CPF ou CNPJ/);
    await user.type(taxId, '12345678901');
    expect(taxId).toHaveValue('123.456.789-01');

    await user.clear(taxId);
    await user.type(taxId, '12345678000190');
    expect(taxId).toHaveValue('12.345.678/0001-90');
  });

  it('blocks an invalid submit and shows every field error', async () => {
    const user = userEvent.setup();
    const submit = vi.fn();
    render(<FarmerForm submit={submit} onSaved={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Salvar produtor' }));

    expect(submit).not.toHaveBeenCalled();
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    expect(
      screen.getByText('Informe um CPF (11 dígitos) ou um CNPJ (14 dígitos).'),
    ).toBeInTheDocument();
  });

  it('clears a field error as soon as the field is corrected', async () => {
    const user = userEvent.setup();
    render(<FarmerForm submit={vi.fn()} onSaved={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Salvar produtor' }));
    await user.type(screen.getByLabelText(/Nome completo/), 'Maria');

    expect(
      screen.queryByText('Informe o nome completo (3 a 120 caracteres).'),
    ).not.toBeInTheDocument();
  });

  it('submits the exact API payload and reports the saved farmer', async () => {
    const submit = vi.fn().mockResolvedValue(savedFarmer);
    const onSaved = vi.fn();
    render(<FarmerForm submit={submit} onSaved={onSaved} />);

    const user = await fillValidForm();
    await user.click(screen.getByRole('button', { name: 'Salvar produtor' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(savedFarmer));
    expect(submit).toHaveBeenCalledWith({
      fullName: 'Maria Silva',
      taxId: '12345678901',
      contact: '(94) 99999-0000',
      propertyName: 'Sítio Boa Vista',
    });
  });

  it('pre-fills the masked tax ID when editing', () => {
    render(
      <FarmerForm
        initial={savedFarmer}
        submit={vi.fn()}
        onSaved={vi.fn()}
      />,
    );

    expect(screen.getByLabelText(/Nome completo/)).toHaveValue('Maria Silva');
    expect(screen.getByLabelText(/CPF ou CNPJ/)).toHaveValue('123.456.789-01');
    expect(screen.getByLabelText(/Nome da propriedade/)).toHaveValue(
      'Sítio Boa Vista',
    );
  });

  it('surfaces a duplicate tax ID without navigating away', async () => {
    const submit = vi
      .fn()
      .mockRejectedValue(new ApiError(409, 'Tax ID already registered'));
    const onSaved = vi.fn();
    render(<FarmerForm submit={submit} onSaved={onSaved} />);

    const user = await fillValidForm();
    await user.click(screen.getByRole('button', { name: 'Salvar produtor' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'CPF/CNPJ já cadastrado.',
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('disables the fields and the save button while saving', async () => {
    let resolveSubmit: (farmer: Farmer) => void = () => undefined;
    const submit = vi.fn(
      () =>
        new Promise<Farmer>((resolve) => {
          resolveSubmit = resolve;
        }),
    );
    render(<FarmerForm submit={submit} onSaved={vi.fn()} />);

    const user = await fillValidForm();
    await user.click(screen.getByRole('button', { name: 'Salvar produtor' }));

    expect(screen.getByLabelText(/Nome completo/)).toBeDisabled();
    expect(screen.getByLabelText(/CPF ou CNPJ/)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Salvar/ })).toBeDisabled();

    resolveSubmit(savedFarmer);
    await waitFor(() =>
      expect(screen.getByLabelText(/Nome completo/)).not.toBeDisabled(),
    );
  });
});
