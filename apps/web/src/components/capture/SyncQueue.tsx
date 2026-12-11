'use client';

import Link from 'next/link';
import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { sampleQueue, type StoredSample } from '@/lib/db/dexie';
import { syncEngine } from '@/lib/sync/engine';
import { OfflineBanner, useOnlineStatus } from './OfflineBanner';
import { SyncStatusBadge } from './SyncStatusBadge';

const DATE_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

function formatCollectedAt(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : DATE_FORMATTER.format(date);
}

function shortId(value: string): string {
  return value.length > 8 ? value.slice(0, 8) : value;
}

export function SyncQueue() {
  const [items, setItems] = useState<StoredSample[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const online = useOnlineStatus();

  useEffect(() => {
    const subscription = liveQuery(() => sampleQueue.list()).subscribe({
      next: (rows) => {
        setItems(rows);
        setLoadError(null);
      },
      error: () => {
        setLoadError('Não foi possível ler a fila local neste aparelho.');
      },
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSync = async () => {
    if (syncing) return;

    if (!navigator.onLine) {
      setMessage('Sem conexão. Os dados continuam salvos no aparelho.');
      return;
    }

    setSyncing(true);
    setMessage(null);

    try {
      const result = await syncEngine.syncNow();

      if (result.failed > 0) {
        setMessage(
          'Algumas coletas foram recusadas pelo servidor. Veja o motivo em cada item.',
        );
      } else if (result.pending > 0) {
        setMessage(
          result.lastError ??
            'Sincronização pendente. Os dados continuam salvos no aparelho.',
        );
      } else {
        setMessage(
          result.synced > 0
            ? 'Sincronização concluída.'
            : 'Nenhuma coleta pendente para enviar.',
        );
      }
    } catch {
      setMessage('Não foi possível sincronizar agora. Tente novamente.');
    } finally {
      setSyncing(false);
    }
  };

  const handleRetry = async (item: StoredSample) => {
    if (retryingId !== null) return;

    setRetryingId(item.id);
    setMessage(null);

    try {
      await sampleQueue.requeue(item.id);

      if (!navigator.onLine) {
        setMessage(
          'Sem conexão. O item voltou para a fila e será enviado quando a internet voltar.',
        );
        return;
      }

      const result = await syncEngine.syncNow();
      setMessage(
        result.failed > 0
          ? result.lastError ?? 'O servidor recusou a coleta.'
          : result.pending > 0
            ? result.lastError ??
              'A coleta continua na fila. Tente novamente em instantes.'
            : 'Coleta sincronizada.',
      );
    } catch {
      setMessage('Não foi possível tentar novamente. Tente mais tarde.');
    } finally {
      setRetryingId(null);
    }
  };

  const pending = items.filter((item) => item.status === 'queued').length;
  const failed = items.filter((item) => item.status === 'failed').length;

  return (
    <div className="flex flex-col gap-4 py-4">
      <PageHeader
        title="Fila de sincronização"
        description="Coletas salvas neste aparelho. Nenhum item é apagado nesta versão."
        actions={
          <Button onClick={() => void handleSync()} loading={syncing}>
            Sincronizar agora
          </Button>
        }
      />

      <OfflineBanner />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{items.length} no total</Badge>
        {pending > 0 ? <Badge tone="warning">{pending} na fila</Badge> : null}
        {failed > 0 ? <Badge tone="danger">{failed} com falha</Badge> : null}
        {!online ? <Badge tone="warning">Sem conexão</Badge> : null}
      </div>

      {message ? (
        <p
          role="status"
          className="rounded-card border border-default bg-surface px-3 py-2 text-sm text-text"
        >
          {message}
        </p>
      ) : null}

      {loadError ? (
        <p
          role="alert"
          className="rounded-card border border-danger bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {loadError}
        </p>
      ) : null}

      {items.length === 0 && loadError === null ? (
        <EmptyState
          title="Nenhuma coleta na fila"
          description="Registre uma coleta para vê-la aqui, mesmo sem internet."
          action={
            <Link
              href="/capture"
              className="mt-2 inline-flex min-h-12 items-center justify-center rounded-card bg-primary px-5 text-base font-semibold text-on-primary"
            >
              Ir para a captura
            </Link>
          }
        />
      ) : null}

      <ul className="flex flex-col gap-3">
        {items.map((item) => {
          const retriable = item.status !== 'synced';

          return (
            <li key={item.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span
                      className="font-mono text-sm font-semibold text-text"
                      title={item.clientSampleId}
                    >
                      #{shortId(item.clientSampleId)}
                    </span>
                    <span className="text-sm text-muted">
                      Coletado em {formatCollectedAt(item.collectedAt)}
                    </span>
                  </div>
                  <SyncStatusBadge status={item.status} />
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">pH</dt>
                    <dd className="font-medium text-text">{item.ph}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Tentativas</dt>
                    <dd className="font-medium text-text">{item.attempts}</dd>
                  </div>
                  <div className="col-span-2 flex justify-between gap-2">
                    <dt className="text-muted">Coordenadas locais</dt>
                    <dd className="font-mono text-xs font-medium text-text">
                      {item.latitude}, {item.longitude}
                    </dd>
                  </div>
                </dl>

                {item.lastError ? (
                  <p className="rounded-card bg-danger/10 px-3 py-2 text-sm text-danger">
                    {item.lastError}
                  </p>
                ) : null}

                {retriable ? (
                  <Button
                    variant="secondary"
                    loading={retryingId === item.id}
                    disabled={retryingId !== null && retryingId !== item.id}
                    onClick={() => void handleRetry(item)}
                  >
                    Tentar de novo
                  </Button>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>

      <Link
        href="/capture"
        className="text-center text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        Voltar para a captura
      </Link>
    </div>
  );
}
