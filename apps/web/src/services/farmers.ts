import { ApiError } from './api-client';
import { apiClient } from './auth';
import type { FarmerInput } from '@/lib/validation/farmer';

export interface Farmer {
  id: string;
  fullName: string;
  taxId: string;
  contact: string;
  propertyName: string;
  createdAt: string;
  updatedAt: string;
}

/** Subset of `ApiClient` used by the slice, so tests can inject a stub. */
export interface FarmersApi {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body?: unknown): Promise<T>;
}

export class FarmersService {
  constructor(private readonly client: FarmersApi) {}

  list(): Promise<Farmer[]> {
    return this.client.get<Farmer[]>('/farmers');
  }

  get(id: string): Promise<Farmer> {
    return this.client.get<Farmer>(`/farmers/${id}`);
  }

  create(input: FarmerInput): Promise<Farmer> {
    return this.client.post<Farmer>('/farmers', input);
  }

  update(id: string, input: FarmerInput): Promise<Farmer> {
    return this.client.patch<Farmer>(`/farmers/${id}`, input);
  }
}

/**
 * The API speaks English for conflicts and DTO errors. Map by status so the UI
 * stays in pt-BR without leaking backend strings.
 */
export function farmerErrorMessage(
  error: unknown,
  fallback = 'Não foi possível salvar os dados. Tente novamente.',
): string {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'CPF/CNPJ já cadastrado.';
    if (error.status === 404) return 'Produtor não encontrado.';
    if (error.status === 400 || error.status === 422) {
      return 'Dados inválidos. Revise os campos e tente novamente.';
    }
    return error.message;
  }

  return fallback;
}

export const farmersService = new FarmersService(apiClient);
