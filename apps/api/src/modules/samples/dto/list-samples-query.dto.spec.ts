import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SampleStatus } from '../../../generated/prisma/enums.js';
import { ListSamplesQueryDto } from './list-samples-query.dto.js';

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(ListSamplesQueryDto, payload));

describe('ListSamplesQueryDto', () => {
  it('defaults to PENDING_VALIDATION when status is omitted', async () => {
    await expect(errorsFor({})).resolves.toHaveLength(0);
    expect(plainToInstance(ListSamplesQueryDto, {}).status).toBe(
      SampleStatus.PENDING_VALIDATION,
    );
  });

  it('accepts an explicit status', async () => {
    await expect(errorsFor({ status: 'APPROVED' })).resolves.toHaveLength(0);
    expect(plainToInstance(ListSamplesQueryDto, { status: 'APPROVED' }).status).toBe(
      SampleStatus.APPROVED,
    );
  });

  it('rejects an unknown status', async () => {
    const errors = await errorsFor({ status: 'FOO' });

    expect(errors.map((error) => error.property)).toContain('status');
  });
});
