import { describe, expect, it, vi } from 'vitest';

vi.mock('$stores/config.svelte', () => ({
  configStore: {
    configs: { featureRoadTax: true, featureNct: true, inspectionName: 'NCT', timezone: 'UTC' }
  }
}));
vi.mock('$stores/vehicle.svelte', () => ({ vehicleStore: { selectedId: 'v1' } }));
vi.mock('$stores/road-tax.svelte', () => ({
  roadTaxStore: { loadedFor: 'v1', roadTaxes: [{ expiryDate: '2026-06-15', isCompleted: false }] }
}));
vi.mock('$stores/insurance.svelte', () => ({ insuranceStore: {} }));
const nctStore = vi.hoisted(() => ({ loadedFor: 'v1', ncts: [] as object[] }));
vi.mock('$stores/nct.svelte', () => ({ nctStore }));
vi.mock('$stores/reminder.svelte', () => ({ reminderStore: {} }));
vi.mock('$stores/tyre.svelte', () => ({ tyreStore: {} }));

vi.mock('$lib/helper/format.helper', () => ({
  formatCalendarDay: (day: Date) => day.toDateString()
}));

import {
  buildComplianceRows,
  mostUrgent,
  type ComplianceRow
} from '$feature/overview/compliance-rows';

const detailOn = (today: string) => buildComplianceRows(new Date(`${today}T12:00:00Z`))[0].detail;

describe('compliance row expiry wording', () => {
  it('says expired once the date has passed', () => {
    expect(detailOn('2026-06-16')).toMatch(/^Expired /);
  });

  it('says expires up to and including the day itself', () => {
    expect(detailOn('2026-06-15')).toMatch(/^Expires /);
    expect(detailOn('2026-06-01')).toMatch(/^Expires /);
  });
});

describe('compliance row for an inspection', () => {
  const row = (change: object, today = '2026-12-30') => {
    const nct = { testDate: '2024-11-11', expiryDate: '2026-12-22', result: 'pass' };
    nctStore.ncts = [{ ...nct, renewalStatus: 'active', bookedDate: null, ...change }];
    const { value, tone, detail } = buildComplianceRows(new Date(`${today}T12:00:00Z`))[1]!;
    return { value, tone, detail };
  };
  const booked = { renewalStatus: 'booked', bookedDate: '2027-01-14', bookedTime: '10:30' };

  it('shows a booked test with its date and time, and still says it expired', () => {
    expect(row(booked)).toEqual({
      value: 'Booked',
      tone: 'warn',
      detail: 'Thu Jan 14 2027, 10:30 · Expired Tue Dec 22 2026'
    });
    expect(row({ ...booked, expiryDate: '2027-02-01' }).tone).toBe('ok');
  });

  it('asks for the result once the test day has passed', () => {
    expect(row(booked, '2027-01-14').value).toBe('Booked');
    expect(row(booked, '2027-01-15')).toMatchObject({ value: 'No result yet', tone: 'warn' });
  });

  it('follows the dates when nothing is booked', () => {
    expect(row({})).toMatchObject({ tone: 'danger' });
    expect(row({ renewalStatus: 'pending' }).value).toBe('Booking pending');
    expect(row({ renewalStatus: 'completed' }).tone).toBe('neutral');
  });
});

describe('what the banner puts first', () => {
  const row = (label: string, tone: ComplianceRow['tone'], due?: number) =>
    ({ label, tone, due }) as ComplianceRow;
  const order = (...rows: ComplianceRow[]) => mostUrgent(rows).map((item) => item.label);

  it('an expired NCT before insurance that still has weeks, even while its booking is pending', () => {
    expect(order(row('Insurance', 'warn', 18), row('NCT', 'warn', -8))).toEqual([
      'NCT',
      'Insurance'
    ]);
  });

  it('something overdue that nobody is dealing with before a test that is booked', () => {
    expect(order(row('NCT', 'warn', -40), row('Road tax', 'danger', -2))[0]).toBe('Road tax');
  });

  it('otherwise the nearest date, leaving out what is fine', () => {
    expect(
      order(row('Tax', 'warn', 20), row('NCT', 'warn', 5), row('Reminders', 'ok', 60))
    ).toEqual(['NCT', 'Tax']);
  });

  it('knows the date behind a pending booking', () => {
    nctStore.ncts = [
      {
        testDate: '2024-11-11',
        expiryDate: '2026-12-22',
        result: 'pass',
        renewalStatus: 'pending',
        bookedDate: null
      }
    ];
    expect(buildComplianceRows(new Date('2026-12-30T12:00:00Z'))[1]!.due).toBe(-8);
  });
});
