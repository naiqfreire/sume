'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

interface QueueSnapshot {
  key: string;
  state: Exclude<QueueState, 'loading'>;
  samples: AuditSample[];
  error: string | null;
}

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

export type AuditFeedback = 'approved' | 'rejected';

export interface AuditQueueProps {
  /** One-time decision feedback passed from the server page; null normally. */
  feedback?: AuditFeedback | null;
}

const FEEDBACK_MESSAGES: Record<AuditFeedback, string> = {
  approved: 'Amostra aprovada com sucesso.',
  rejected: 'Amostra rejeitada.',
};

const FEEDBACK_BORDER_CLASSES: Record<AuditFeedback, string> = {
  approved: 'border-success',
  rejected: 'border-danger',
};

const FEEDBACK_ICON_CLASSES: Record<AuditFeedback, string> = {
  approved: 'text-success',
  rejected: 'text-danger',
};

/** How long the floating decision feedback stays in the viewport. */
const FEEDBACK_DISMISS_MS = 2000;

export function AuditQueue({ feedback: initialFeedback = null }: AuditQueueProps) {
  const router = useRouter();
  const replace = router.replace;
  const [status, setStatus] = useState<SampleStatus>('PENDING_VALIDATION');
  const [reloadKey, setReloadKey] = useState(0);
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null);
  // Capture the mount-time feedback: clearing ?feedback= re-renders the page
  // without it, but the floating box must survive for this mount only.
  const [feedback, setFeedback] = useState<AuditFeedback | null>(initialFeedback);

  useEffect(() => {
    if (initialFeedback !== null) {
      replace('/audit');
    }
  }, [initialFeedback, replace]);

  useEffect(() => {
    if (feedback === null) {
      return undefined;
    }
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  const requestKey = `${status}:${reloadKey}`;
  const current =
    snapshot !== null && snapshot.key === requestKey ? snapshot : null;
  const state: QueueState = current?.state ?? 'loading';
  const samples = current?.samples ?? [];
  const error = current?.error ?? null;

  useEffect(() => {
    let active = true;

    samplesService
      .listByStatus(status)
      .then((result) => {
        if (!active) return;
        setSnapshot({
          key: requestKey,
          state: 'ready',
          samples: result,
          error: null,
        });
      })
      .catch((caught: unknown) => {
        if (!active) return;

        if (caught instanceof ApiError && caught.status === 403) {
          setSnapshot({
            key: requestKey,
            state: 'forbidden',
            samples: [],
            error: null,
          });
          return;
        }

        setSnapshot({
          key: requestKey,
          state: 'error',
          samples: [],
          error:
            caught instanceof ApiError
              ? caught.message
              : 'Não foi possível carregar a fila de auditoria.',
        });
      });

    return () => {
      active = false;
    };
  }, [status, requestKey]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Auditoria"
        description="Revise as amostras de solo antes de publicá-las no observatório."
      />

      {feedback !== null ? (
        <p
          role="status"
          className={`pointer-events-none fixed inset-x-4 top-20 z-50 mx-auto flex w-full max-w-md items-center justify-center gap-2 rounded-card border bg-white px-4 py-3 text-center text-sm text-black shadow-lg ${FEEDBACK_BORDER_CLASSES[feedback]}`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-5 w-5 shrink-0 ${FEEDBACK_ICON_CLASSES[feedback]}`}
          >
            {feedback === 'approved' ? (
              <path d="M20 6 9 17l-5-5" />
            ) : (
              <>
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </>
            )}
          </svg>
          <span>{FEEDBACK_MESSAGES[feedback]}</span>
        </p>
      ) : null}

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
                  href={`/audit/${sample.id}`}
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
