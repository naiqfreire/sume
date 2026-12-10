import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateFarmerDto } from './update-farmer.dto.js';

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(UpdateFarmerDto, payload));

const invalidProperties = async (
  payload: Record<string, unknown>,
): Promise<string[]> => (await errorsFor(payload)).map((error) => error.property);

describe('UpdateFarmerDto', () => {
  it('accepts an empty patch', async () => {
    await expect(errorsFor({})).resolves.toHaveLength(0);
  });

  it('accepts a single field', async () => {
    await expect(
      errorsFor({ contact: '(94) 98888-1111' }),
    ).resolves.toHaveLength(0);
  });

  it('normalizes a masked tax ID when present', async () => {
    const dto = plainToInstance(UpdateFarmerDto, {
      taxId: '12.345.678/0001-90',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.taxId).toBe('12345678000190');
  });

  it('leaves an omitted tax ID undefined so the field is optional', async () => {
    expect(plainToInstance(UpdateFarmerDto, {}).taxId).toBeUndefined();
  });

  it('rejects an invalid tax ID when present', async () => {
    await expect(
      invalidProperties({ taxId: '123' }),
    ).resolves.toContain('taxId');
  });

  it('rejects an invalid field when present', async () => {
    await expect(
      invalidProperties({ fullName: 'Al' }),
    ).resolves.toContain('fullName');
  });

  it.each(['fullName', 'taxId', 'contact', 'propertyName'])(
    'rejects an explicit null %s instead of treating it as absent',
    async (field) => {
      await expect(
        invalidProperties({ [field]: null }),
      ).resolves.toContain(field);
    },
  );
});
