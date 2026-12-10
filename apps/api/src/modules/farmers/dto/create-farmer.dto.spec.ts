import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateFarmerDto } from './create-farmer.dto.js';

const validPayload = {
  fullName: 'Maria Silva',
  taxId: '123.456.789-01',
  contact: '(94) 99999-0000',
  propertyName: 'Sítio Boa Vista',
};

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(CreateFarmerDto, payload));

const invalidProperties = async (
  payload: Record<string, unknown>,
): Promise<string[]> => (await errorsFor(payload)).map((error) => error.property);

describe('CreateFarmerDto', () => {
  it('accepts a masked CPF and normalizes it to digits', async () => {
    await expect(errorsFor(validPayload)).resolves.toHaveLength(0);
    expect(plainToInstance(CreateFarmerDto, validPayload).taxId).toBe(
      '12345678901',
    );
  });

  it('accepts a masked CNPJ and normalizes it to digits', async () => {
    const payload = { ...validPayload, taxId: '12.345.678/0001-90' };

    await expect(errorsFor(payload)).resolves.toHaveLength(0);
    expect(plainToInstance(CreateFarmerDto, payload).taxId).toBe(
      '12345678000190',
    );
  });

  it('rejects a tax ID that is not 11 or 14 digits', async () => {
    await expect(
      invalidProperties({ ...validPayload, taxId: '123.456.789-0' }),
    ).resolves.toContain('taxId');
  });

  it.each([[['12345678901', '999']], [12345678901]])(
    'rejects a non-string tax ID instead of coercing it',
    async (taxId) => {
      await expect(
        invalidProperties({ ...validPayload, taxId }),
      ).resolves.toContain('taxId');
    },
  );

  it('rejects a full name shorter than 3 characters', async () => {
    await expect(
      invalidProperties({ ...validPayload, fullName: 'Al' }),
    ).resolves.toContain('fullName');
  });

  it('rejects a full name longer than 120 characters', async () => {
    await expect(
      invalidProperties({ ...validPayload, fullName: 'a'.repeat(121) }),
    ).resolves.toContain('fullName');
  });

  it('rejects a contact shorter than 5 characters', async () => {
    await expect(
      invalidProperties({ ...validPayload, contact: '1234' }),
    ).resolves.toContain('contact');
  });

  it('rejects a property name shorter than 2 characters', async () => {
    await expect(
      invalidProperties({ ...validPayload, propertyName: 'X' }),
    ).resolves.toContain('propertyName');
  });

  it('rejects a missing tax ID', async () => {
    const { taxId: _taxId, ...withoutTaxId } = validPayload;

    await expect(invalidProperties(withoutTaxId)).resolves.toContain('taxId');
  });
});
