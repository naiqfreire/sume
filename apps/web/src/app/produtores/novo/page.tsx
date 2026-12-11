'use client';

import { useRouter } from 'next/navigation';
import { FarmerForm } from '@/components/farmers/FarmerForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { RequireRole } from '@/lib/auth/session';
import { farmersService } from '@/services/farmers';

const ALLOWED_ROLES = ['ADMIN', 'FIELD_AGENT'] as const;

function NewFarmerScreen() {
  const router = useRouter();

  return (
    <>
      <PageHeader
        title="Novo produtor"
        description="Registre os dados cadastrais do produtor rural. O CPF/CNPJ fica em tabela separada das amostras de solo (LGPD)."
      />

      <FarmerForm
        submit={(payload) => farmersService.create(payload)}
        onSaved={() => {
          router.push('/produtores');
        }}
      />
    </>
  );
}

export default function NewFarmerPage() {
  return (
    <RequireRole roles={ALLOWED_ROLES}>
      <NewFarmerScreen />
    </RequireRole>
  );
}
