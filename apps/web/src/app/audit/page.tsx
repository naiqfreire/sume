import type { Metadata } from 'next';
import { AuditQueue, type AuditFeedback } from '@/components/audit/AuditQueue';
import { RequireRole } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Auditoria',
};

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { feedback: rawFeedback } = await searchParams;
  const feedback: AuditFeedback | null =
    rawFeedback === 'approved' || rawFeedback === 'rejected'
      ? rawFeedback
      : null;

  return (
    <RequireRole roles={['ADMIN']}>
      <AuditQueue feedback={feedback} />
    </RequireRole>
  );
}
