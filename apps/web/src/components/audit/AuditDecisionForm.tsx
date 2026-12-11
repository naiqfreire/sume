'use client';

import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  AUDIT_CONFIRM_LABELS,
  AUDIT_DECISION_LABELS,
  AUDIT_NOTE_MAX_LENGTH,
  normalizeAuditNote,
  validateAuditNote,
  type AuditDecision,
} from '@/lib/audit/labels';
import { ApiError } from '@/services/api-client';
import { samplesService, type AuditSample } from '@/services/samples';

export interface AuditDecisionFormProps {
  sample: AuditSample;
  onDecided?: (sample: AuditSample) => void;
  onConflict?: () => void;
}

const DECISION_OUTCOMES: Record<AuditDecision, string> = {
  APPROVED:
    'A amostra será aprovada e passará a contar nas estatísticas públicas.',
  REJECTED:
    'A amostra será rejeitada e ficará fora das estatísticas públicas.',
};

export function AuditDecisionForm({
  sample,
  onDecided,
  onConflict,
}: AuditDecisionFormProps) {
  const noteId = useId();
  const confirmTitleId = useId();

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<AuditDecision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    if (confirming === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirming(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirming]);

  const isReviewed = sample.status !== 'PENDING_VALIDATION';

  if (isReviewed) {
    return (
      <Card>
        <p className="text-sm text-muted">
          Esta amostra já foi revisada e não aceita nova decisão.
        </p>
      </Card>
    );
  }

  const startConfirmation = (decision: AuditDecision) => {
    const validation = validateAuditNote(note);
    if (validation !== null) {
      setNoteError(validation);
      return;
    }

    setNoteError(null);
    setError(null);
    setConflict(false);
    setConfirming(decision);
  };

  const submitDecision = async () => {
    if (confirming === null || submitting) return;

    const validation = validateAuditNote(note);
    if (validation !== null) {
      setNoteError(validation);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const updated = await samplesService.audit(
        sample.id,
        confirming,
        normalizeAuditNote(note),
      );
      setConfirming(null);
      setNote('');
      onDecided?.(updated);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setConfirming(null);
        setConflict(true);
        onConflict?.();
      } else if (caught instanceof ApiError) {
        setError(caught.message);
      } else {
        setError('Não foi possível registrar a decisão. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {conflict ? (
        <p
          role="status"
          className="rounded-card border border-warning bg-warning/10 px-3 py-2 text-sm text-warning"
        >
          Esta amostra já foi revisada por outro usuário.
        </p>
      ) : null}

      <Card className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="text-sm font-medium text-text">
            Observação (opcional)
          </label>
          <textarea
            id={noteId}
            rows={3}
            maxLength={AUDIT_NOTE_MAX_LENGTH}
            disabled={submitting}
            value={note}
            aria-invalid={noteError ? true : undefined}
            onChange={(event) => {
              setNote(event.target.value);
              setNoteError(null);
            }}
            className="min-h-24 w-full rounded-card border border-default bg-surface px-3 py-2 text-base text-text placeholder:text-muted"
            placeholder="Justifique a decisão, se necessário."
          />
          <p className="text-xs text-muted">
            Máximo de {AUDIT_NOTE_MAX_LENGTH} caracteres.
          </p>
          {noteError ? (
            <p role="alert" className="text-sm text-danger">
              {noteError}
            </p>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-card border border-danger bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {error}
          </p>
        ) : null}

        {confirming === null ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              fullWidth
              onClick={() => startConfirmation('APPROVED')}
              disabled={submitting}
            >
              {AUDIT_DECISION_LABELS.APPROVED}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => startConfirmation('REJECTED')}
              disabled={submitting}
            >
              {AUDIT_DECISION_LABELS.REJECTED}
            </Button>
          </div>
        ) : (
          <div
            role="group"
            aria-labelledby={confirmTitleId}
            className="flex flex-col gap-3 rounded-card border border-default bg-surface-alt p-3"
          >
            <div className="flex flex-col gap-1">
              <p id={confirmTitleId} className="text-sm font-semibold text-text">
                {AUDIT_CONFIRM_LABELS[confirming]}
              </p>
              <p className="text-sm text-muted">
                {DECISION_OUTCOMES[confirming]}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                fullWidth
                autoFocus
                loading={submitting}
                variant={confirming === 'REJECTED' ? 'danger' : 'primary'}
                onClick={() => void submitDecision()}
              >
                {AUDIT_CONFIRM_LABELS[confirming]}
              </Button>
              <Button
                variant="secondary"
                fullWidth
                disabled={submitting}
                onClick={() => setConfirming(null)}
              >
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
