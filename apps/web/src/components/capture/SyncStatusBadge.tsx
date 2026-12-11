import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { SampleQueueStatus } from '@/lib/db/dexie';

export type SyncDisplayStatus = SampleQueueStatus | 'saving' | 'syncing';

interface StatusDefinition {
  tone: BadgeTone;
  label: string;
}

const STATUS: Record<SyncDisplayStatus, StatusDefinition> = {
  saving: { tone: 'neutral', label: 'Salvando no aparelho…' },
  queued: { tone: 'warning', label: 'Salvo no aparelho' },
  syncing: { tone: 'info', label: 'Sincronizando' },
  synced: { tone: 'success', label: 'Sincronizado' },
  failed: { tone: 'danger', label: 'Falha — tentar de novo' },
};

export interface SyncStatusBadgeProps {
  status: SyncDisplayStatus;
  className?: string;
}

export function SyncStatusBadge({ status, className }: SyncStatusBadgeProps) {
  const definition = STATUS[status];

  return (
    <Badge tone={definition.tone} className={className}>
      {definition.label}
    </Badge>
  );
}
