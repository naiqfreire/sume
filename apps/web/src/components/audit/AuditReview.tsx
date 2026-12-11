'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Spinner } from '@/components/ui/Spinner';
import { formatSampleDate } from '@/lib/audit/labels';
import { ApiError } from '@/services/api-client';
import { samplesService, type AuditSample } from '@/services/samples';
import { AuditDecisionForm } from './AuditDecisionForm';
import { SampleSummary } from './SampleSummary';
import { StatusBadge } from './StatusBadge';

export interface AuditReviewProps {
  sampleId: string;
}

type ReviewState = 'loading' | 'ready' | 'not-found' | 'error' | 'forbidden';

interface ReviewSnapshot {
  key: string;
  state: Exclude<ReviewState, 'loading'>;
  error: string | null;
}

export function AuditReview({ sampleId }: AuditReviewProps) {
  const router = useRouter();
  const [sample, setSample] = useState<AuditSample | null>(null);
  const [conflict, setConflict] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [snapshot, setSnapshot] = useState<ReviewSnapshot | null>(null);

  const requestKey = `${sampleId}:${reloadKey}`;
  const current =
    snapshot !== null && snapshot.key === requestKey ? snapshot : null;
  const state: ReviewState = current?.state ?? 'loading';
  const error = current?.error ?? null;

  useEffect(() => {
    let active = true;

    samplesService
      .getById(sampleId)
      .then((found) => {
        if (!active) return;

        if (found === null) {
          setSample(null);
          setSnapshot({ key: requestKey, state: 'not-found', error: null });
          return;
        }

        setSample(found);
        setSnapshot({ key: requestKey, state: 'ready', error: null });
      })
      .catch((caught: unknown) => {
        if (!active) return;

        if (caught instanceof ApiError && caught.status === 403) {
          setSnapshot({ key: requestKey, state: 'forbidden', error: null });
          return;
        }

        setSnapshot({
          key: requestKey,
          state: 'error',
          error:
            caught instanceof ApiError
              ? caught.message
              : 'Não foi possível carregar a amostra.',
        });
      });

    return () => {
      active = false;
    };
  }, [sampleId, requestKey]);

  const handleConflict = () => {
    setConflict(true);
    setReloadKey((value) => value + 1);
  };

  /** A recorded decision ends the review: back to the queue with feedback. */
  const handleDecided = (updated: AuditSample) => {
    const feedback = updated.status === 'APPROVED' ? 'approved' : 'rejected';
    router.push(`/audit?feedback=${feedback}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/audit"
        className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        ← Voltar para a fila
      </Link>

      {state === 'loading' ? <Spinner label="Carregando amostra…" /> : null}

      {state === 'forbidden' ? (
        <EmptyState
          title="Acesso não autorizado"
          description="Sua conta não tem permissão para revisar amostras."
        />
      ) : null}

      {state === 'not-found' ? (
        <EmptyState
          title="Amostra não encontrada"
          description="Ela pode ter saído da janela de 100 amostras por status ou ter sido removida."
          action={
            <Link
              href="/audit"
              className="text-sm font-medium text-primary underline-offset-2 hover:underline"
            >
              Ver a fila de auditoria
            </Link>
          }
        />
      ) : null}

      {state === 'error' ? (
        <EmptyState
          title="Não foi possível carregar a amostra"
          description={error ?? undefined}
          action={
            <Button onClick={() => setReloadKey((value) => value + 1)}>
              Tentar novamente
            </Button>
          }
        />
      ) : null}

      {state === 'ready' && sample !== null ? (
        <>
          {conflict ? (
            <p
              role="status"
              className="rounded-card border border-warning bg-warning/10 px-3 py-2 text-sm text-warning"
            >
              Esta amostra já foi revisada. A fila foi atualizada com o status
              atual.
            </p>
          ) : null}

          <PageHeader
            title="Revisão da amostra"
            description={`Coletada em ${formatSampleDate(sample.collectedAt)}`}
            actions={<StatusBadge status={sample.status} />}
          />

          <SampleSummary sample={sample} />

          <AuditDecisionForm
            sample={sample}
            onDecided={handleDecided}
            onConflict={handleConflict}
          />
        </>
      ) : null}
    </div>
  );
}
