import type { Metadata } from 'next';
import { AuditReview } from '@/components/audit/AuditReview';
import { RequireRole } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Revisão da amostra',
};

export default async function AuditoriaReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RequireRole roles={['ADMIN']}>
      <AuditReview sampleId={id} />
    </RequireRole>
  );
}
