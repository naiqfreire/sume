import type { Metadata } from 'next';
import { AuditQueue } from '@/components/audit/AuditQueue';
import { RequireRole } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Auditoria',
};

export default function AuditoriaPage() {
  return (
    <RequireRole roles={['ADMIN']}>
      <AuditQueue />
    </RequireRole>
  );
}
