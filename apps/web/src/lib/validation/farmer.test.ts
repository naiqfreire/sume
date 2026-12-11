import { describe, expect, it } from 'vitest';
import {
  FARMER_LIMITS,
  formatTaxId,
  onlyDigits,
  toFarmerPayload,
  validateFarmer,
  type FarmerFormValues,
} from './farmer';

const validCpf: FarmerFormValues = {
  fullName: 'Maria Silva',
  taxId: '123.456.789-01',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

describe('onlyDigits', () => {
  it('strips punctuation, spaces and letters', () => {
    expect(onlyDigits('12.345.678/0001-90')).toBe('12345678000190');
    expect(onlyDigits('CPF 123 456 789 01')).toBe('12345678901');
  });

  it('returns an empty string when there is no digit', () => {
    expect(onlyDigits('abc')).toBe('');
  });
});

describe('formatTaxId', () => {
  it('formats an 11-digit CPF', () => {
    expect(formatTaxId('12345678901')).toBe('123.456.789-01');
  });

  it('formats a 14-digit CNPJ', () => {
    expect(formatTaxId('12345678000190')).toBe('12.345.678/0001-90');
  });

  it('strips a pasted mask instead of duplicating punctuation', () => {
    expect(formatTaxId('123.456.789-01')).toBe('123.456.789-01');
    expect(formatTaxId('12.345.678/0001-90')).toBe('12.345.678/0001-90');
  });

  it('formats partial input progressively', () => {
    expect(formatTaxId('')).toBe('');
    expect(formatTaxId('123')).toBe('123');
    expect(formatTaxId('1234')).toBe('123.4');
    expect(formatTaxId('1234567')).toBe('123.456.7');
    expect(formatTaxId('123456789012')).toBe('12.345.678/9012');
  });

  it('caps the input at 14 digits', () => {
    expect(formatTaxId('12345678901234567890')).toBe('12.345.678/9012-34');
  });

  it('ignores letters typed into the field', () => {
    expect(formatTaxId('abc123def456ghi78901')).toBe('123.456.789-01');
  });
});

describe('validateFarmer', () => {
  it('accepts a masked CPF payload', () => {
    expect(validateFarmer(validCpf)).toEqual({});
  });

  it('accepts a masked CNPJ payload', () => {
    expect(validateFarmer({ ...validCpf, taxId: '12.345.678/0001-90' })).toEqual(
      {},
    );
  });

  it.each(['1234567890', '123456789012', '1234567890123'])(
    'rejects a tax ID with an invalid length (%s)',
    (taxId) => {
      expect(validateFarmer({ ...validCpf, taxId }).taxId).toBe(
        'Informe um CPF (11 dígitos) ou um CNPJ (14 dígitos).',
      );
    },
  );

  it('rejects an empty tax ID', () => {
    expect(validateFarmer({ ...validCpf, taxId: '' }).taxId).toBeDefined();
  });

  it('enforces the backend lengths for fullName', () => {
    expect(FARMER_LIMITS.fullName).toEqual({ min: 3, max: 120 });
    expect(validateFarmer({ ...validCpf, fullName: 'Al' }).fullName).toBe(
      'Informe o nome completo (3 a 120 caracteres).',
    );
    expect(
      validateFarmer({ ...validCpf, fullName: 'a'.repeat(121) }).fullName,
    ).toBeDefined();
    expect(validateFarmer({ ...validCpf, fullName: 'Ana' }).fullName).toBeUndefined();
    expect(
      validateFarmer({ ...validCpf, fullName: 'a'.repeat(120) }).fullName,
    ).toBeUndefined();
  });

  it('enforces the backend lengths for contact', () => {
    expect(FARMER_LIMITS.contact).toEqual({ min: 5, max: 120 });
    expect(validateFarmer({ ...validCpf, contact: '1234' }).contact).toBe(
      'Informe o contato (5 a 120 caracteres).',
    );
    expect(
      validateFarmer({ ...validCpf, contact: 'a'.repeat(121) }).contact,
    ).toBeDefined();
    expect(validateFarmer({ ...validCpf, contact: '11999' }).contact).toBeUndefined();
  });

  it('enforces the backend lengths for propertyName', () => {
    expect(FARMER_LIMITS.propertyName).toEqual({ min: 2, max: 120 });
    expect(validateFarmer({ ...validCpf, propertyName: 'X' }).propertyName).toBe(
      'Informe o nome da propriedade (2 a 120 caracteres).',
    );
    expect(
      validateFarmer({ ...validCpf, propertyName: 'a'.repeat(121) }).propertyName,
    ).toBeDefined();
    expect(validateFarmer({ ...validCpf, propertyName: 'Sítio' }).propertyName).toBeUndefined();
  });

  it('trims text fields before measuring them', () => {
    expect(validateFarmer({ ...validCpf, fullName: '  Al  ' }).fullName).toBe(
      'Informe o nome completo (3 a 120 caracteres).',
    );
    expect(
      validateFarmer({ ...validCpf, propertyName: ' X ' }).propertyName,
    ).toBeDefined();
  });

  it('reports every invalid field at once', () => {
    expect(
      validateFarmer({
        fullName: '',
        taxId: '',
        contact: '',
        propertyName: '',
      }),
    ).toEqual({
      fullName: 'Informe o nome completo (3 a 120 caracteres).',
      taxId: 'Informe um CPF (11 dígitos) ou um CNPJ (14 dígitos).',
      contact: 'Informe o contato (5 a 120 caracteres).',
      propertyName: 'Informe o nome da propriedade (2 a 120 caracteres).',
    });
  });
});

describe('toFarmerPayload', () => {
  it('sends trimmed text and a digits-only tax ID', () => {
    expect(
      toFarmerPayload({
        fullName: '  Maria Silva ',
        taxId: '123.456.789-01',
        contact: ' (94) 99999-0000 ',
        propertyName: ' Sítio Boa Vista  ',
      }),
    ).toEqual({
      fullName: 'Maria Silva',
      taxId: '12345678901',
      contact: '(94) 99999-0000',
      propertyName: 'Sítio Boa Vista',
    });
  });

  it('normalizes a CNPJ to 14 digits', () => {
    expect(
      toFarmerPayload({ ...validCpf, taxId: '12.345.678/0001-90' }).taxId,
    ).toBe('12345678000190');
  });

  it('never truncates a tax ID silently', () => {
    expect(toFarmerPayload({ ...validCpf, taxId: '123456789012345' }).taxId).toBe(
      '123456789012345',
    );
  });
});
