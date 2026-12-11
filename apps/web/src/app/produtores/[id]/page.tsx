'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { FarmerForm } from '@/components/farmers/FarmerForm';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Spinner } from '@/components/ui/Spinner';
import { RequireRole } from '@/lib/auth/session';
import { ApiError } from '@/services/api-client';
import { farmersService, type Farmer } from '@/services/farmers';

const ALLOWED_ROLES = ['ADMIN', 'FIELD_AGENT'] as const;

type LoadState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; farmer: Farmer };

function loadErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status !== 400) {
    return error.message;
  }
  return 'Não foi possível carregar o produtor. Tente novamente.';
}

function EditFarmerScreen({ id }: { id: string }) {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    farmersService
      .get(id)
      .then((farmer) => {
        if (!active) return;
        setState({ status: 'ready', farmer });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: 'not-found' });
          return;
        }
        setState({ status: 'error', message: loadErrorMessage(error) });
      });

    return () => {
      active = false;
    };
  }, [id, reloadToken]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setReloadToken((token) => token + 1);
  }, []);

  if (state.status === 'loading') {
    return <Spinner label="Carregando produtor…" fullScreen />;
  }

  if (state.status === 'not-found') {
    return (
      <div className="py-6">
        <EmptyState
          title="Produtor não encontrado"
          description="O cadastro pode ter sido removido ou o endereço está incorreto."
          action={
            <Link
              href="/produtores"
              className="mt-2 inline-flex min-h-12 items-center justify-center rounded-card border border-default bg-surface px-5 text-base font-semibold text-text hover:bg-surface-alt"
            >
              Voltar para a lista
            </Link>
          }
        />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3 rounded-card border border-danger bg-danger/10 px-4 py-3">
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
        <Button variant="secondary" onClick={retry}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Editar produtor"
        description={state.farmer.fullName}
      />

      <FarmerForm
        initial={state.farmer}
        submitLabel="Salvar alterações"
        submit={(payload) => farmersService.update(id, payload)}
        onSaved={() => {
          router.push('/produtores');
        }}
      />
    </>
  );
}

export default function EditFarmerPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';

  return (
    <RequireRole roles={ALLOWED_ROLES}>
      <EditFarmerScreen id={id} />
    </RequireRole>
  );
}
