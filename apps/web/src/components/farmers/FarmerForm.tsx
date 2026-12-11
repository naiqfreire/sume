'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import {
  formatTaxId,
  toFarmerPayload,
  validateFarmer,
  type FarmerErrors,
  type FarmerField,
  type FarmerFormValues,
  type FarmerInput,
} from '@/lib/validation/farmer';
import { farmerErrorMessage, type Farmer } from '@/services/farmers';

export interface FarmerFormProps {
  initial?: Farmer;
  submit: (payload: FarmerInput) => Promise<Farmer>;
  onSaved: (farmer: Farmer) => void;
  submitLabel?: string;
}

const EMPTY_VALUES: FarmerFormValues = {
  fullName: '',
  taxId: '',
  contact: '',
  propertyName: '',
};

function toFormValues(initial?: Farmer): FarmerFormValues {
  if (!initial) return EMPTY_VALUES;
  return {
    fullName: initial.fullName,
    taxId: formatTaxId(initial.taxId),
    contact: initial.contact,
    propertyName: initial.propertyName,
  };
}

export function FarmerForm({
  initial,
  submit,
  onSaved,
  submitLabel = 'Salvar produtor',
}: FarmerFormProps) {
  const [values, setValues] = useState<FarmerFormValues>(() =>
    toFormValues(initial),
  );
  const [errors, setErrors] = useState<FarmerErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleChange =
    (field: FarmerField) =>
    (event: ChangeEvent<HTMLInputElement>): void => {
      const raw = event.target.value;
      const value = field === 'taxId' ? formatTaxId(raw) : raw;

      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => {
        if (current[field] === undefined) return current;
        const next = { ...current };
        delete next[field];
        return next;
      });
    };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validateFarmer(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setServerError(null);
    setSaving(true);

    try {
      const saved = await submit(toFarmerPayload(values));
      onSaved(saved);
    } catch (error) {
      setServerError(farmerErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
      {serverError ? (
        <p
          role="alert"
          className="rounded-card border border-danger bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {serverError}
        </p>
      ) : null}

      <Card className="flex flex-col gap-4">
        <TextField
          label="Nome completo"
          name="fullName"
          autoComplete="name"
          required
          disabled={saving}
          value={values.fullName}
          error={errors.fullName}
          onChange={handleChange('fullName')}
        />

        <TextField
          label="CPF ou CNPJ"
          name="taxId"
          inputMode="numeric"
          autoComplete="off"
          required
          disabled={saving}
          value={values.taxId}
          hint="Somente números: CPF (11 dígitos) ou CNPJ (14 dígitos)."
          error={errors.taxId}
          onChange={handleChange('taxId')}
        />

        <TextField
          label="Contato"
          name="contact"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          disabled={saving}
          value={values.contact}
          hint="Telefone ou outro meio de contato, com DDD."
          error={errors.contact}
          onChange={handleChange('contact')}
        />

        <TextField
          label="Nome da propriedade"
          name="propertyName"
          autoComplete="off"
          required
          disabled={saving}
          value={values.propertyName}
          error={errors.propertyName}
          onChange={handleChange('propertyName')}
        />
      </Card>

      <div className="sticky bottom-20 z-10 rounded-card bg-bg/95 py-1 backdrop-blur">
        <Button
          type="submit"
          fullWidth
          loading={saving}
          disabled={saving}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
