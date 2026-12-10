import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditDecision, AuditSampleDto } from './audit-sample.dto.js';

const errorsFor = (payload: Record<string, unknown>) =>
  validate(plainToInstance(AuditSampleDto, payload));

const invalidProperties = async (
  payload: Record<string, unknown>,
): Promise<string[]> => (await errorsFor(payload)).map((error) => error.property);

describe('AuditSampleDto', () => {
  it('accepts an approval without a note', async () => {
    await expect(
      errorsFor({ decision: AuditDecision.APPROVED }),
    ).resolves.toHaveLength(0);
  });

  it('accepts a rejection with a note', async () => {
    await expect(
      errorsFor({ decision: 'REJECTED', note: 'pH fora da faixa' }),
    ).resolves.toHaveLength(0);
  });

  it('rejects PENDING_VALIDATION as a decision', async () => {
    await expect(
      invalidProperties({ decision: 'PENDING_VALIDATION' }),
    ).resolves.toContain('decision');
  });

  it('rejects an unknown decision', async () => {
    await expect(invalidProperties({ decision: 'approved' })).resolves.toContain(
      'decision',
    );
  });

  it('rejects a missing decision', async () => {
    await expect(invalidProperties({})).resolves.toContain('decision');
  });

  it('rejects a note longer than 1000 characters', async () => {
    await expect(
      invalidProperties({
        decision: 'APPROVED',
        note: 'a'.repeat(1001),
      }),
    ).resolves.toContain('note');
  });

  it('rejects a non-string note', async () => {
    await expect(
      invalidProperties({ decision: 'APPROVED', note: 42 }),
    ).resolves.toContain('note');
  });
});
