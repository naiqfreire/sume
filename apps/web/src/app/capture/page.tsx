import type { Metadata } from 'next';
import { SampleForm } from '@/components/capture/SampleForm';
import { RequireRole } from '@/lib/auth/session';

export const metadata: Metadata = {
  title: 'Captura de solo',
};

export default function CapturePage() {
  return (
    <RequireRole roles={['FIELD_AGENT', 'ADMIN']}>
      <SampleForm />
    </RequireRole>
  );
}
