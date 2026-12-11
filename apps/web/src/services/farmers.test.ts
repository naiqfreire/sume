import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-client';
import {
  FarmersService,
  farmerErrorMessage,
  type Farmer,
  type FarmersApi,
} from './farmers';

const farmer: Farmer = {
  id: '0f0a2a34-0f4f-4f0a-9f1a-1f2b3c4d5e6f',
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
  createdAt: '2026-01-01T12:00:00.000Z',
  updatedAt: '2026-01-01T12:00:00.000Z',
};

const payload = {
  fullName: 'Maria Silva',
  taxId: '12345678901',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

function createApi() {
  const get = vi.fn();
  const post = vi.fn();
  const patch = vi.fn();
  const api: FarmersApi = { get, post, patch };
  return { api, get, post, patch };
}

describe('FarmersService', () => {
  it('lists farmers with GET /farmers', async () => {
    const { api, get } = createApi();
    get.mockResolvedValue([farmer]);

    await expect(new FarmersService(api).list()).resolves.toEqual([farmer]);
    expect(get).toHaveBeenCalledWith('/farmers');
  });

  it('loads one farmer with GET /farmers/:id', async () => {
    const { api, get } = createApi();
    get.mockResolvedValue(farmer);

    await expect(new FarmersService(api).get(farmer.id)).resolves.toEqual(farmer);
    expect(get).toHaveBeenCalledWith(`/farmers/${farmer.id}`);
  });

  it('creates a farmer with the exact payload on POST /farmers', async () => {
    const { api, post } = createApi();
    post.mockResolvedValue(farmer);

    await new FarmersService(api).create(payload);
    expect(post).toHaveBeenCalledWith('/farmers', payload);
  });

  it('updates a farmer with the exact payload on PATCH /farmers/:id', async () => {
    const { api, patch } = createApi();
    patch.mockResolvedValue(farmer);

    await new FarmersService(api).update(farmer.id, payload);
    expect(patch).toHaveBeenCalledWith(`/farmers/${farmer.id}`, payload);
  });
});

describe('farmerErrorMessage', () => {
  it('translates a duplicate tax ID to pt-BR', () => {
    expect(
      farmerErrorMessage(
        new ApiError(409, 'Tax ID already registered'),
      ),
    ).toBe('CPF/CNPJ já cadastrado.');
  });

  it('translates a missing farmer to pt-BR', () => {
    expect(farmerErrorMessage(new ApiError(404, 'Farmer not found'))).toBe(
      'Produtor não encontrado.',
    );
  });

  it('replaces English DTO validation messages with a pt-BR summary', () => {
    expect(
      farmerErrorMessage(
        new ApiError(400, 'taxId must be an 11-digit CPF or 14-digit CNPJ'),
      ),
    ).toBe('Dados inválidos. Revise os campos e tente novamente.');
    expect(
      farmerErrorMessage(new ApiError(422, 'fullName must be longer than 3')),
    ).toBe('Dados inválidos. Revise os campos e tente novamente.');
  });

  it('keeps the pt-BR network message from the client', () => {
    expect(
      farmerErrorMessage(
        new ApiError(0, 'Não foi possível conectar ao servidor. Verifique sua conexão.'),
      ),
    ).toBe('Não foi possível conectar ao servidor. Verifique sua conexão.');
  });

  it('keeps pt-BR auth and server messages', () => {
    expect(farmerErrorMessage(new ApiError(403, 'Você não tem permissão para esta ação.'))).toBe(
      'Você não tem permissão para esta ação.',
    );
    expect(farmerErrorMessage(new ApiError(500, 'Erro no servidor. Tente novamente em instantes.'))).toBe(
      'Erro no servidor. Tente novamente em instantes.',
    );
  });

  it('falls back to a generic pt-BR message for unknown errors', () => {
    expect(farmerErrorMessage(new Error('boom'))).toBe(
      'Não foi possível salvar os dados. Tente novamente.',
    );
  });

  it('accepts a screen-specific fallback', () => {
    expect(
      farmerErrorMessage(
        new Error('boom'),
        'Não foi possível carregar os produtores. Tente novamente.',
      ),
    ).toBe('Não foi possível carregar os produtores. Tente novamente.');
  });
});
