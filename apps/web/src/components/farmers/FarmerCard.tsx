import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { formatTaxId } from '@/lib/validation/farmer';
import type { Farmer } from '@/services/farmers';

export interface FarmerCardProps {
  farmer: Farmer;
}

export function FarmerCard({ farmer }: FarmerCardProps) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="truncate text-base font-semibold text-text">
            {farmer.fullName}
          </h2>
          <p className="truncate text-sm text-muted">{farmer.propertyName}</p>
        </div>
        <Link
          href={`/produtores/${farmer.id}`}
          className="inline-flex min-h-11 shrink-0 items-center rounded-card px-3 text-sm font-semibold text-primary hover:bg-surface-alt"
        >
          Editar
        </Link>
      </div>

      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            CPF/CNPJ
          </dt>
          <dd className="text-text">{formatTaxId(farmer.taxId)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">
            Contato
          </dt>
          <dd className="truncate text-text">{farmer.contact}</dd>
        </div>
      </dl>
    </Card>
  );
}
