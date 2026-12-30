import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';

import {
  currentPolicy,
  daysUntil,
  expiryStatus,
  hasHistoryFor,
  niceStep,
  recentActivity,
  summariseSeries,
  toCalendarDay
} from '$lib/domain/dashboard';

const TZ = 'Europe/Dublin';
const now = new Date('2026-12-28T12:00:00Z');

describe('dashboard dates', () => {
  it('keeps a date-only value on its own day', () => {
    expect(format(toCalendarDay('2026-12-22', 'America/New_York'), 'yyyy-MM-dd')).toBe(
      '2026-12-22'
    );
  });

  it('reads a timestamp in the configured time zone', () => {
    expect(format(toCalendarDay('2027-06-30T23:00:00.000Z', TZ), 'yyyy-MM-dd')).toBe('2027-07-01');
  });

  it('counts whole days until a date', () => {
    expect(daysUntil('2026-12-22', now, TZ)).toBe(-6);
    expect(daysUntil('2027-01-14', now, TZ)).toBe(17);
  });

  it('grades expiry by urgency', () => {
    expect(expiryStatus(-6)).toEqual({ kind: 'overdue', days: 6, tone: 'danger' });
    expect(expiryStatus(0)).toEqual({ kind: 'today', days: 0, tone: 'danger' });
    expect(expiryStatus(30).tone).toBe('warn');
    expect(expiryStatus(31).tone).toBe('ok');
  });
});

describe('dashboard insurance selection', () => {
  const policy = (provider: string, endDate: string | null, isCompleted = false) => ({
    provider,
    endDate,
    isCompleted
  });

  it('uses the renewal, not the expired policy it replaced', () => {
    const picked = currentPolicy([policy('Old', '2025-10-17'), policy('New', '2027-10-17')], TZ);
    expect(picked?.provider).toBe('New');
  });

  it('prefers a policy with no end date', () => {
    const picked = currentPolicy([policy('Dated', '2027-10-17'), policy('Rolling', null)], TZ);
    expect(picked?.provider).toBe('Rolling');
  });

  it('ignores completed policies', () => {
    expect(currentPolicy([policy('Done', '2027-10-17', true)], TZ)).toBeUndefined();
  });
});

describe('dashboard trend figures', () => {
  it('sums or averages the months that have data', () => {
    expect(summariseSeries([10, null, 30], true)).toBe(40);
    expect(summariseSeries([2, null, 4], false)).toBe(3);
    expect(summariseSeries([null], true)).toBeNull();
  });

  it('compares periods only when the history covers the earlier one', () => {
    const start = new Date(2026, 0, 1);
    expect(hasHistoryFor([{ date: '2025-12-15' }], start, TZ)).toBe(true);
    expect(hasHistoryFor([{ date: '2026-03-01' }], start, TZ)).toBe(false);
    expect(hasHistoryFor([], start, TZ)).toBe(false);
  });

  it('picks round axis steps', () => {
    expect(niceStep(283, 4)).toBe(100);
    expect(niceStep(1.97, 4)).toBe(0.5);
    expect(niceStep(0, 4)).toBeGreaterThan(0);
  });
});

describe('dashboard recent activity', () => {
  it('merges fuel and maintenance, newest first, within the limit', () => {
    const items = recentActivity(
      [
        { date: '2026-12-01', cost: 60, fuelAmount: 30 },
        { date: '2026-10-01', cost: 50, fuelAmount: 25 }
      ],
      [{ date: '2026-11-18', cost: 240, serviceCenter: 'Northside' }],
      2,
      TZ
    );
    expect(items.map((item) => [item.kind, item.cost])).toEqual([
      ['fuel', 60],
      ['maintenance', 240]
    ]);
  });
});
