import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';

export default function HomePage() {
  return (
    <div className="flex flex-col gap-4 py-4">
      <PageHeader
        title="Observatório de Solos"
        description="Médias de acidez e fertilidade agregadas por células hexagonais H3, sem expor coordenadas ou dados de produtores."
      />

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning">Em construção</Badge>
          <Badge tone="info">H3 resolução 7</Badge>
        </div>
        <h2 className="text-lg font-semibold text-text">
          Mapa público chega na Task 5
        </h2>
        <p className="text-sm text-muted">
          A fundação do PWA já está pronta: tema visual, sessão autenticada,
          cliente de API e navegação por perfil. O mapa Leaflet com filtros de pH
          e data substituirá este espaço reservado.
        </p>
        <div className="pt-1">
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-card border border-default bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-alt"
          >
            Entrar para capturar dados
          </Link>
        </div>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="text-base font-semibold text-text">Privacidade</h2>
        <p className="text-sm text-muted">
          O observatório público nunca recebe coordenadas exatas nem consulta os
          dados pessoais dos produtores (LGPD).
        </p>
      </Card>
    </div>
  );
}
