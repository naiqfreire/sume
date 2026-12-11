'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FarmerList, type FarmerListStatus } from '@/components/farmers/FarmerList';
import { PageHeader } from '@/components/ui/PageHeader';
import { RequireRole } from '@/lib/auth/session';
import {
  farmerErrorMessage,
  farmersService,
  type Farmer,
} from '@/services/farmers';

const ALLOWED_ROLES = ['ADMIN', 'FIELD_AGENT'] as const;

function FarmersScreen() {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [status, setStatus] = useState<FarmerListStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    farmersService
      .list()
      .then((data) => {
        if (!active) return;
        setFarmers(data);
        setStatus('ready');
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          farmerErrorMessage(
            loadError,
            'Não foi possível carregar os produtores. Tente novamente.',
          ),
        );
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  const retry = useCallback(() => {
    setStatus('loading');
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  return (
    <>
      <PageHeader
        title="Produtores"
        description="Cadastro dos produtores rurais atendidos. Os dados pessoais ficam restritos a usuários autenticados."
        actions={
          <Link
            href="/produtores/novo"
            className="inline-flex min-h-12 items-center justify-center rounded-card bg-primary px-4 text-base font-semibold text-on-primary hover:bg-primary-strong"
          >
            Novo produtor
          </Link>
        }
      />

      <FarmerList
        farmers={farmers}
        status={status}
        error={error}
        onRetry={retry}
      />
    </>
  );
}

export default function FarmersPage() {
  return (
    <RequireRole roles={ALLOWED_ROLES}>
      <FarmersScreen />
    </RequireRole>
  );
}
