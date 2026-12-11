import type { Metadata } from 'next';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export const metadata: Metadata = {
  title: 'Sem conexão',
};

export default function OfflinePage() {
  return (
    <div className="flex flex-col gap-4 py-8">
      <PageHeader
        title="Você está sem conexão"
        description="Os dados de campo continuam seguros no aparelho e serão sincronizados quando a rede voltar."
      />
      <Card className="flex flex-col gap-2">
        <p className="text-sm text-muted">
          Verifique o Wi-Fi ou os dados móveis. Depois recarregue a página para
          retomar a captura ou a auditoria.
        </p>
        <a
          href="/"
          className="inline-flex min-h-12 w-fit items-center justify-center rounded-card bg-primary px-5 text-base font-semibold text-on-primary hover:bg-primary-strong"
        >
          Tentar novamente
        </a>
      </Card>
    </div>
  );
}
