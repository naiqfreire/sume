'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import type { Farmer } from '@/services/farmers';
import { FarmerCard } from './FarmerCard';

export type FarmerListStatus = 'loading' | 'error' | 'ready';

export interface FarmerListProps {
  farmers: Farmer[];
  status: FarmerListStatus;
  error?: string | null;
  onRetry?: () => void;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export function FarmerList({
  farmers,
  status,
  error,
  onRetry,
}: FarmerListProps) {
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const term = normalize(query);
    if (term.length === 0) return farmers;
    return farmers.filter(
      (farmer) =>
        normalize(farmer.fullName).includes(term) ||
        normalize(farmer.propertyName).includes(term),
    );
  }, [farmers, query]);

  if (status === 'loading') {
    return (
      <div className="py-10">
        <Spinner label="Carregando produtores…" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 rounded-card border border-danger bg-danger/10 px-4 py-3">
        <p role="alert" className="text-sm text-danger">
          {error ?? 'Não foi possível carregar os produtores.'}
        </p>
        {onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Tentar novamente
          </Button>
        ) : null}
      </div>
    );
  }

  if (farmers.length === 0) {
    return (
      <EmptyState
        title="Nenhum produtor cadastrado"
        description="Cadastre o primeiro produtor para vincular as amostras de solo ao longo do acompanhamento."
        action={
          <Link
            href="/produtores/novo"
            className="mt-2 inline-flex min-h-12 items-center justify-center rounded-card bg-primary px-5 text-base font-semibold text-on-primary hover:bg-primary-strong"
          >
            Cadastrar produtor
          </Link>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label="Buscar"
        type="search"
        name="farmer-search"
        placeholder="Buscar por nome ou propriedade"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      <p className="text-sm text-muted">
        {visible.length === 1
          ? '1 produtor encontrado'
          : `${visible.length} produtores encontrados`}
      </p>

      {visible.length === 0 ? (
        <EmptyState
          title={`Nenhum produtor encontrado para “${query.trim()}”.`}
          description="Revise a busca ou limpe o campo para ver todos os produtores."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((farmer) => (
            <li key={farmer.id}>
              <FarmerCard farmer={farmer} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
