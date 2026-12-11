export const FARMER_LIMITS = {
  fullName: { min: 3, max: 120 },
  contact: { min: 5, max: 120 },
  propertyName: { min: 2, max: 120 },
} as const;

export interface FarmerFormValues {
  fullName: string;
  taxId: string;
  contact: string;
  propertyName: string;
}

export type FarmerField = keyof FarmerFormValues;
export type FarmerErrors = Partial<Record<FarmerField, string>>;

/** Exact payload accepted by the backend `CreateFarmerDto`/`UpdateFarmerDto`. */
export interface FarmerInput {
  fullName: string;
  taxId: string;
  contact: string;
  propertyName: string;
}

export const FARMER_ERRORS = {
  fullName: 'Informe o nome completo (3 a 120 caracteres).',
  taxId: 'Informe um CPF (11 dígitos) ou um CNPJ (14 dígitos).',
  contact: 'Informe o contato (5 a 120 caracteres).',
  propertyName: 'Informe o nome da propriedade (2 a 120 caracteres).',
} as const;

const MAX_TAX_ID_DIGITS = 14;
const CPF_GROUPS = [3, 3, 3, 2] as const;
const CNPJ_GROUPS = [2, 3, 3, 4, 2] as const;

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function applyGroups(
  digits: string,
  groups: readonly number[],
  separators: readonly string[],
): string {
  let cursor = 0;
  let formatted = '';

  groups.forEach((size, index) => {
    if (cursor >= digits.length) return;
    const chunk = digits.slice(cursor, cursor + size);
    formatted += `${separators[index]}${chunk}`;
    cursor += size;
  });

  return formatted;
}

/**
 * Progressive CPF/CNPJ mask. Non-digits are dropped, the value is capped at
 * 14 digits, and anything at 12+ digits is laid out as a CNPJ.
 */
export function formatTaxId(value: string): string {
  const digits = onlyDigits(value).slice(0, MAX_TAX_ID_DIGITS);

  if (digits.length === 0) return '';
  if (digits.length <= 11) return applyGroups(digits, CPF_GROUPS, ['', '.', '.', '-']);
  return applyGroups(digits, CNPJ_GROUPS, ['', '.', '.', '/', '-']);
}

function isWithinBounds(value: string, bounds: { min: number; max: number }): boolean {
  return value.length >= bounds.min && value.length <= bounds.max;
}

/**
 * Mirrors the backend DTO: the tax ID is only checked for 11 or 14 digits, not
 * for valid check digits, so the two layers cannot disagree.
 */
export function validateFarmer(values: FarmerFormValues): FarmerErrors {
  const errors: FarmerErrors = {};
  const fullName = values.fullName.trim();
  const contact = values.contact.trim();
  const propertyName = values.propertyName.trim();
  const taxId = onlyDigits(values.taxId);

  if (!isWithinBounds(fullName, FARMER_LIMITS.fullName)) {
    errors.fullName = FARMER_ERRORS.fullName;
  }

  if (taxId.length !== 11 && taxId.length !== 14) {
    errors.taxId = FARMER_ERRORS.taxId;
  }

  if (!isWithinBounds(contact, FARMER_LIMITS.contact)) {
    errors.contact = FARMER_ERRORS.contact;
  }

  if (!isWithinBounds(propertyName, FARMER_LIMITS.propertyName)) {
    errors.propertyName = FARMER_ERRORS.propertyName;
  }

  return errors;
}

export function toFarmerPayload(values: FarmerFormValues): FarmerInput {
  return {
    fullName: values.fullName.trim(),
    taxId: onlyDigits(values.taxId),
    contact: values.contact.trim(),
    propertyName: values.propertyName.trim(),
  };
}
