import { Card } from '@/components/ui/Card';
import {
  formatCoordinates,
  formatMetric,
  formatSampleDate,
  SAMPLE_METRIC_FIELDS,
  SAMPLE_METRIC_LABELS,
} from '@/lib/audit/labels';
import type { AuditSample } from '@/services/samples';

export interface SampleSummaryProps {
  sample: AuditSample;
}

interface DetailRowProps {
  label: string;
  value: string;
  mono?: boolean;
}

function DetailRow({ label, value, mono = false }: DetailRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd
        className={
          mono
            ? 'break-all text-right font-mono text-xs leading-5 text-text'
            : 'text-right font-medium text-text'
        }
      >
        {value}
      </dd>
    </div>
  );
}

export function SampleSummary({ sample }: SampleSummaryProps) {
  return (
    <Card className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SAMPLE_METRIC_FIELDS.map((field) => (
          <div
            key={field}
            className="rounded-card bg-surface-alt px-3 py-2"
          >
            <dt className="text-xs font-medium text-muted">
              {SAMPLE_METRIC_LABELS[field]}
            </dt>
            <dd className="text-lg font-semibold text-text">
              {formatMetric(sample[field])}
            </dd>
          </div>
        ))}
      </dl>

      <dl className="flex flex-col gap-2 text-sm">
        <DetailRow
          label="Data de coleta"
          value={formatSampleDate(sample.collectedAt)}
        />
        <DetailRow
          label="Localização"
          value={formatCoordinates(sample.latitude, sample.longitude)}
        />
        {sample.reviewedAt ? (
          <DetailRow
            label="Revisada em"
            value={formatSampleDate(sample.reviewedAt)}
          />
        ) : null}
      </dl>

      {sample.reviewerNote ? (
        <div className="rounded-card border border-default bg-surface-alt px-3 py-2">
          <p className="text-xs font-medium text-muted">Nota da revisão</p>
          <p className="text-sm text-text">{sample.reviewerNote}</p>
        </div>
      ) : null}
    </Card>
  );
}
