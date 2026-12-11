'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { sampleQueue } from '@/lib/db/dexie';
import { captureCurrentLocation } from '@/lib/geo/geolocation';
import { syncEngine, submitCapture } from '@/lib/sync/engine';
import {
  currentDateTimeLocal,
  emptySampleForm,
  newClientSampleId,
  toSamplePayload,
  validateSampleForm,
  type SampleField,
  type SampleFormErrors,
  type SampleFormValues,
} from '@/lib/validation/sample';
import { OfflineBanner } from './OfflineBanner';
import { SyncStatusBadge, type SyncDisplayStatus } from './SyncStatusBadge';

type FormStatus = 'idle' | 'saving' | 'saved' | 'syncing' | 'synced' | 'failed';

type NutrientKey =
  | 'aluminum'
  | 'calcium'
  | 'magnesium'
  | 'potassium'
  | 'phosphorus';

const NUTRIENTS: ReadonlyArray<{ field: NutrientKey; label: string }> = [
  { field: 'aluminum', label: 'Alumínio' },
  { field: 'calcium', label: 'Cálcio' },
  { field: 'magnesium', label: 'Magnésio' },
  { field: 'potassium', label: 'Potássio' },
  { field: 'phosphorus', label: 'Fósforo' },
];

const BADGE_STATUS: Record<Exclude<FormStatus, 'idle'>, SyncDisplayStatus> = {
  saving: 'saving',
  saved: 'queued',
  syncing: 'syncing',
  synced: 'synced',
  failed: 'failed',
};

interface GeoFeedback {
  tone: 'success' | 'error';
  message: string;
}

function formatCoordinate(value: number): string {
  return value.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
}

export function SampleForm() {
  const [values, setValues] = useState<SampleFormValues>(() => ({
    ...emptySampleForm(),
    collectedAt: currentDateTimeLocal(),
  }));
  const [errors, setErrors] = useState<SampleFormErrors>({});
  const [status, setStatus] = useState<FormStatus>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [geoFeedback, setGeoFeedback] = useState<GeoFeedback | null>(null);
  const [locating, setLocating] = useState(false);

  const updateField = (field: SampleField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (current[field] === undefined) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setStatus('idle');
    setSubmitError(null);
  };

  const clearCoordinateErrors = () => {
    setErrors((current) => {
      if (current.latitude === undefined && current.longitude === undefined) {
        return current;
      }
      const next = { ...current };
      delete next.latitude;
      delete next.longitude;
      return next;
    });
  };

  const handleLocate = async () => {
    if (locating) return;

    setLocating(true);
    setGeoFeedback(null);

    try {
      const result = await captureCurrentLocation();

      if (result.ok) {
        setValues((current) => ({
          ...current,
          latitude: formatCoordinate(result.latitude),
          longitude: formatCoordinate(result.longitude),
        }));
        clearCoordinateErrors();
        setGeoFeedback({
          tone: 'success',
          message: `Localização capturada (precisão de ${Math.round(result.accuracy)} m).`,
        });
      } else {
        setGeoFeedback({ tone: 'error', message: result.message });
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving' || status === 'syncing') return;

    const nextErrors = validateSampleForm(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStatus('idle');
      setSubmitError('Revise os campos destacados antes de salvar.');
      return;
    }

    setSubmitError(null);
    setStatus('saving');

    try {
      const result = await submitCapture(
        toSamplePayload(values, newClientSampleId()),
        {
          queue: sampleQueue,
          engine: syncEngine,
          isOnline: () => navigator.onLine,
        },
        {
          onSaved: () => setStatus('saved'),
          onSyncing: () => setStatus('syncing'),
        },
      );

      if (result.outcome === 'synced') {
        setStatus('synced');
      } else if (result.outcome === 'failed') {
        setStatus('failed');
      } else {
        setStatus('saved');
      }

      if (result.sync?.lastError) {
        setSubmitError(result.sync.lastError);
      }

      setValues({ ...emptySampleForm(), collectedAt: currentDateTimeLocal() });
    } catch (error) {
      setStatus('failed');
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar a coleta no aparelho.',
      );
    }
  };

  return (
    <div className="flex flex-col gap-4 py-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-text">
          Captura de solo
        </h1>
        <p className="text-sm text-muted">
          A coleta é salva primeiro no aparelho. Se houver internet, o envio
          acontece em seguida.
        </p>
      </header>

      <OfflineBanner />

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Card className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-text">Resultado da análise</h2>

          <TextField
            label="pH"
            name="ph"
            inputMode="decimal"
            autoComplete="off"
            required
            hint="Valor entre 0 e 14."
            value={values.ph}
            error={errors.ph}
            onChange={(event) => updateField('ph', event.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {NUTRIENTS.map(({ field, label }) => (
              <TextField
                key={field}
                label={label}
                name={field}
                inputMode="decimal"
                autoComplete="off"
                required
                hint="Maior ou igual a zero."
                value={values[field]}
                error={errors[field]}
                onChange={(event) => updateField(field, event.target.value)}
              />
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold text-text">Local da coleta</h2>
            <p className="text-sm text-muted">
              As coordenadas ficam apenas no aparelho e no envio autenticado; o
              observatório público usa células H3, nunca o ponto exato.
            </p>
          </div>

          <Button
            variant="secondary"
            fullWidth
            loading={locating}
            onClick={() => void handleLocate()}
          >
            Usar minha localização
          </Button>

          {geoFeedback ? (
            <p
              role={geoFeedback.tone === 'error' ? 'alert' : 'status'}
              className={
                geoFeedback.tone === 'error'
                  ? 'text-sm text-danger'
                  : 'text-sm text-success'
              }
            >
              {geoFeedback.message}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              label="Latitude"
              name="latitude"
              inputMode="decimal"
              autoComplete="off"
              required
              hint="Entre -90 e 90."
              value={values.latitude}
              error={errors.latitude}
              onChange={(event) => updateField('latitude', event.target.value)}
            />
            <TextField
              label="Longitude"
              name="longitude"
              inputMode="decimal"
              autoComplete="off"
              required
              hint="Entre -180 e 180."
              value={values.longitude}
              error={errors.longitude}
              onChange={(event) => updateField('longitude', event.target.value)}
            />
          </div>

          <TextField
            label="Data e hora da coleta"
            name="collectedAt"
            type="datetime-local"
            required
            value={values.collectedAt}
            error={errors.collectedAt}
            onChange={(event) => updateField('collectedAt', event.target.value)}
          />
        </Card>

        {submitError ? (
          <p
            role="alert"
            className="rounded-card border border-danger bg-danger/10 px-3 py-2 text-sm text-danger"
          >
            {submitError}
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            fullWidth
            loading={status === 'saving' || status === 'syncing'}
          >
            Salvar coleta
          </Button>

          <div
            aria-live="polite"
            className="flex min-h-6 items-center justify-center"
          >
            {status !== 'idle' ? (
              <SyncStatusBadge status={BADGE_STATUS[status]} />
            ) : null}
          </div>
        </div>

        <Link
          href="/capture/queue"
          className="text-center text-sm font-medium text-primary underline-offset-2 hover:underline"
        >
          Ver fila de sincronização
        </Link>
      </form>
    </div>
  );
}
