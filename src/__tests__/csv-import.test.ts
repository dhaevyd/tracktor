import { describe, expect, it, vi } from 'vitest';

const saved: { filled: boolean }[] = [];
vi.mock('$lib/services/fuel.service', () => ({
  saveFuelLog: async (log: { filled: boolean }) => {
    saved.push(log);
    return { status: 'OK' };
  }
}));
vi.mock('$lib/helper/format.helper', () => ({
  parseWithFormat: (value: string) => new Date(value),
  parseDate: (value: string) => new Date(value)
}));

const { importFuelLogsFromCsv } = await import('$lib/helper/csv.helper');

describe('fuel log CSV import', () => {
  it('saves straight away, reading a blank "full tank" as full like the form does', async () => {
    const row = { date: '2026-01-01', odometer: '1000', fuelAmount: '10', cost: '20' };
    const result = await importFuelLogsFromCsv(
      [row, { ...row, filled: '' }, { ...row, filled: 'no' }, { ...row, filled: 'Yes' }],
      'vehicle',
      'yyyy-MM-dd'
    );
    expect(result).toMatchObject({ imported: 4, failed: 0 });
    expect(saved.map((log) => log.filled)).toEqual([true, true, false, true]);
  });
});
