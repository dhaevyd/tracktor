// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/helper/format.helper', () => ({
  // dd/MM/yyyy, as a user may have chosen
  parseDate: (text: string) => new Date(text.split('/').toReversed().join('-') || 'nothing')
}));

const { nctSchema } = await import('$lib/domain/nct');
const { roadTaxSchema } = await import('$lib/domain/road-tax');
const { insuranceSchema } = await import('$lib/domain/insurance');
const { pollutionCertificateSchema } = await import('$lib/domain/pucc');

const vehicleId = '41a76900-9018-4d15-8b98-17c9dbf6e174';
type Schema = {
  safeParse(data: unknown): {
    error?: { issues: { path: PropertyKey[]; message: string }[] };
  };
};
const problems = (schema: Schema, data: object) =>
  (schema.safeParse({ id: null, vehicleId, ...data }).error?.issues ?? []).map(
    ({ path, message }) => `${path.join('.')}: ${message}`
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-30T09:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('dates that cannot be right', () => {
  it('road tax cannot end before it starts, or on the same day', () => {
    const tax = (renewalDate: string, expiryDate: string) =>
      problems(roadTaxSchema, { renewalDate, expiryDate, amountPaid: 1 });
    expect(tax('2026-06-01', '2027-05-31')).toEqual([]);
    const wrong = ['expiryDate: The expiry date must be after the renewal date.'];
    expect(tax('2026-06-01', '2026-05-31')).toEqual(wrong);
    expect(tax('2026-06-01', '2026-06-01')).toEqual(wrong);
    expect(tax('', '')).toEqual([
      'renewalDate: Enter the renewal date.',
      'expiryDate: Enter the expiry date.'
    ]);
  });

  it('an NCT cannot have been done in the future, or end before it was done', () => {
    const nct = (testDate: string, expiryDate: string, result = 'pass') =>
      problems(nctSchema, { testDate, expiryDate, result });
    expect(nct('2026-12-30', '2028-12-30')).toEqual([]);
    expect(nct('2027-01-14', '2029-01-14')[0]).toMatch(/^testDate: .*cannot be in the future/);
    expect(nct('2026-01-14', '2025-01-14')).toEqual([
      'expiryDate: The expiry date must be after the test date.'
    ]);
    // the form copies the test date for a fail, which certifies nothing
    expect(nct('2026-01-14', '2026-01-14', 'fail')).toEqual([]);
  });

  it('accepts a test done today by someone ahead of the server’s clock', () => {
    vi.setSystemTime(new Date('2026-12-30T12:00:00Z')); // already the 31st in Auckland
    const today = { testDate: '2026-12-31', expiryDate: '2028-12-31', result: 'pass' };
    expect(problems(nctSchema, today)).toEqual([]);
  });

  it('insurance and pollution certificates say what is wrong next to the date', () => {
    const policy = { provider: 'Aviva', policyNumber: 'P-1', cost: 1, notes: null };
    const insurance = (startDate: string, endDate: string) =>
      problems(insuranceSchema, {
        ...policy,
        attachment: null,
        recurrenceType: 'none',
        startDate,
        endDate
      });
    expect(insurance('01/06/2026', '31/05/2027')).toEqual([]);
    expect(insurance('01/06/2026', '31/05/2026')).toEqual([
      'endDate: The end date must be after the start date.'
    ]);
    expect(insurance('01/06/2026', '')).toEqual(['endDate: Enter the end date.']);
    expect(insurance('', '31/05/2026')).toContain('startDate: Enter the start date.');

    const pucc = { certificateNumber: 'C-1', testingCenter: 'Centre', notes: null };
    const certificate = { ...pucc, attachment: null, issueDate: '01/06/2026' };
    expect(
      problems(pollutionCertificateSchema, { ...certificate, expiryDate: '01/05/2026' })
    ).toEqual(['expiryDate: The expiry date must be after the issue date.']);
    expect(
      problems(pollutionCertificateSchema, { ...certificate, recurrenceType: 'yearly' })
    ).toEqual([]);
  });
});
