import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState } from '@/components/ui/EmptyState';

export const metadata: Metadata = {
  title: 'Página não encontrada',
};

export default function NotFound() {
  return (
    <div className="py-10">
      <EmptyState
        title="Página não encontrada"
        description="O endereço acessado não existe ou foi movido."
        action={
          <Link
            href="/"
            className="mt-2 inline-flex min-h-12 items-center justify-center rounded-card bg-primary px-5 text-base font-semibold text-on-primary hover:bg-primary-strong"
          >
            Voltar ao observatório
          </Link>
        }
      />
    </div>
  );
}
