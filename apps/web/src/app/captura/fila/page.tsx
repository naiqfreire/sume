import type { Metadata } from 'next';
import { SyncQueue } from '@/components/capture/SyncQueue';
import { RequireRole } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Fila de sincronização',
};

export default function CaptureQueuePage() {
  return (
    <RequireRole roles={['FIELD_AGENT', 'ADMIN']}>
      <SyncQueue />
    </RequireRole>
  );
}
