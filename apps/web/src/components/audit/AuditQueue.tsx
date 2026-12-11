'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import {
  formatMetric,
  formatSampleDate,
  SAMPLE_STATUSES,
  SAMPLE_STATUS_LABELS,
  type SampleStatus,
} from '@/lib/audit/labels';
import { ApiError } from '@/services/api-client';
import {
  SAMPLES_PAGE_LIMIT,
  samplesService,
  type AuditSample,
} from '@/services/samples';
import { StatusBadge } from './StatusBadge';

type QueueState = 'loading' | 'ready' | 'error' | 'forbidden';

const EMPTY_TITLES: Record<SampleStatus, string> = {
  PENDING_VALIDATION: 'Nenhuma amostra pendente',
  APPROVED: 'Nenhuma amostra aprovada',
  REJECTED: 'Nenhuma amostra rejeitada',
};

const EMPTY_DESCRIPTIONS: Record<SampleStatus, string> = {
  PENDING_VALIDATION:
    'Assim que uma coleta for sincronizada, ela aparece aqui para revisão.',
  APPROVED: 'Nenhuma amostra foi aprovada até agora.',
  REJECTED: 'Nenhuma amostra foi rejeitada até agora.',
};

export function AuditQueue() {
  const [status, setStatus] = useState<SampleStatus>('PENDING_VALIDATION');
  const [samples, setSamples] = useState<AuditSample[]>([]);
  const [state, setState] = useState<QueueState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    setState('loading');
    setError(null);

    samplesService
      .listByStatus(status)
      .then((result) => {
        if (!active) return;
        setSamples(result);
        setState('ready');
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setSamples([]);
        if (caught instanceof ApiError && caught.status === 403) {
          setState('forbidden');
          return;
        }
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'Não foi possível carregar a fila de auditoria.',
        );
        setState('error');
      });

    return () => {
      active = false;
    };
  }, [status, reloadKey]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Auditoria"
        description="Revise as amostras de solo antes de publicá-las no observatório."
      />

      <Select
        label="Status"
        value={status}
        hint="A fila mostra no máximo 100 amostras por status."
        onChange={(event) => setStatus(event.target.value as SampleStatus)}
      >
        {SAMPLE_STATUSES.map((value) => (
          <option key={value} value={value}>
            {SAMPLE_STATUS_LABELS[value]}
          </option>
        ))}
      </Select>

      {state === 'loading' ? <Spinner label="Carregando amostras…" /> : null}

      {state === 'forbidden' ? (
        <EmptyState
          title="Acesso não autorizado"
          description="Sua conta não tem permissão para revisar amostras. Fale com um administrador."
        />
      ) : null}

      {state === 'error' ? (
        <EmptyState
          title="Não foi possível carregar a fila"
          description={error ?? undefined}
          action={
            <Button onClick={() => setReloadKey((value) => value + 1)}>
              Tentar novamente
            </Button>
          }
        />
      ) : null}

      {state === 'ready' && samples.length === 0 ? (
        <EmptyState
          title={EMPTY_TITLES[status]}
          description={EMPTY_DESCRIPTIONS[status]}
        />
      ) : null}

      {state === 'ready' && samples.length > 0 ? (
        <>
          <ul className="flex flex-col gap-2">
            {samples.map((sample) => (
              <li key={sample.id}>
                <Link
                  href={`/auditoria/${sample.id}`}
                  aria-label={`Revisar amostra coletada em ${formatSampleDate(
                    sample.collectedAt,
                  )}`}
                  className="block rounded-card"
                >
                  <Card className="flex flex-col gap-2 transition-colors hover:border-primary">
                    <div className="flex items-center justify-between gap-3">
                      <StatusBadge status={sample.status} />
                      <span className="text-xs text-muted">
                        {formatSampleDate(sample.collectedAt)}
                      </span>
                    </div>
                    <p className="text-sm text-muted">
                      pH{' '}
                      <span className="font-semibold text-text">
                        {formatMetric(sample.ph)}
                      </span>
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>

          {samples.length >= SAMPLES_PAGE_LIMIT ? (
            <p
              role="status"
              className="rounded-card border border-default bg-surface-alt px-3 py-2 text-sm text-muted"
            >
              Mostrando as 100 amostras mais antigas deste status.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
