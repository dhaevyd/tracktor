import { describe, expect, it } from 'vitest';

import { certificateStatus, splitCertificates, usedShare } from '$lib/domain/certificates';

const now = new Date('2026-12-30T12:00:00Z');
const record = (id: string, end: string | null, isCompleted = false) => ({ id, end, isCompleted });
const split = (records: ReturnType<typeof record>[]) => {
  const { open, past } = splitCertificates(records, now, 'UTC');
  return { open: open.map((item) => item.id), past: past.map((item) => item.id) };
};

describe('certificate cards', () => {
  it('keep completed and replaced records apart from the current one', () => {
    expect(
      split([
        record('done', '2026-08-31', true),
        record('replaced', '2026-11-30'),
        record('current', '2027-05-31')
      ])
    ).toEqual({ open: ['current'], past: ['replaced', 'done'] });
  });

  it('keep an expired record open while nothing has replaced it', () => {
    expect(split([record('expired', '2026-11-30')]).open).toEqual(['expired']);
  });

  it('put a record without an end first, and let it replace an expired one', () => {
    expect(split([record('expired', '2026-11-30'), record('ongoing', null)])).toEqual({
      open: ['ongoing'],
      past: ['expired']
    });
  });

  it('let a kind decide which record counts, whatever the dates say', () => {
    const records = [
      { ...record('failed', '2028-01-01'), isCurrent: false },
      { ...record('needs-retest', '2026-11-30'), isCurrent: true }
    ];
    const { open, past } = splitCertificates(records, now, 'UTC');
    expect([open.map((r) => r.id), past.map((r) => r.id)]).toEqual([['needs-retest'], ['failed']]);
  });

  it('say where a record is in its term', () => {
    const status = (start: string, end: string | null) =>
      certificateStatus({ start, end }, now, 'UTC');
    expect(status('2026-12-01', '2027-05-31')).toEqual({ kind: 'left', days: 152, tone: 'ok' });
    expect(status('2026-12-01', '2027-01-15')).toMatchObject({ kind: 'left', tone: 'warn' });
    expect(status('2024-11-11', '2026-12-22')).toEqual({
      kind: 'overdue',
      days: 8,
      tone: 'danger'
    });
    expect(status('2027-01-01', '2027-12-31')).toMatchObject({ kind: 'upcoming', tone: 'neutral' });
    expect(status('2026-01-01', null)).toMatchObject({ kind: 'open-ended', tone: 'ok' });
  });

  it('measure the used part of a term', () => {
    expect(usedShare('2026-12-01', '2027-05-31', now, 'UTC')).toBe(16);
    expect(usedShare('2027-01-01', '2027-05-31', now, 'UTC')).toBe(0);
    expect(usedShare('2026-01-01', '2026-12-29', now, 'UTC')).toBe(100);
  });
});
