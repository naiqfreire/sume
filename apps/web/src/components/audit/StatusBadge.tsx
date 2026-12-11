import { Badge } from '@/components/ui/Badge';
import {
  SAMPLE_STATUS_LABELS,
  SAMPLE_STATUS_TONES,
  type SampleStatus,
} from '@/lib/audit/labels';

export interface StatusBadgeProps {
  status: SampleStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge tone={SAMPLE_STATUS_TONES[status]} className={className}>
      {SAMPLE_STATUS_LABELS[status]}
    </Badge>
  );
}
