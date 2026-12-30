import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.TZ = 'America/New_York';

const schedule = vi.fn();
const cancel = vi.fn();
let pending: { id: number }[] = [];
let items: object[] = [];
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: pending }),
    cancel,
    schedule
  }
}));
vi.mock('$lib/mobile/backend/due', () => ({ collectDue: async () => items }));

const { scheduleNotifications } = await import('$lib/mobile/notifications');
const { planAlerts } = await import('$lib/mobile/alerts');

const nct = { key: 'nct:1', title: 'NCT', vehicle: 'Golf', due: '2027-03-31' };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 1));
  schedule.mockClear();
  cancel.mockClear();
  pending = [];
  items = [nct];
});
afterEach(() => void vi.useRealTimers());

describe('phone notifications', () => {
  it('never asks Android for exact alarms, which would open a settings screen', async () => {
    await scheduleNotifications();
    const sent = schedule.mock.calls[0][0].notifications;
    expect(sent.length).toBeGreaterThan(0);
    expect(
      sent.every((n: { isExactNotification?: boolean }) => n.isExactNotification === false)
    ).toBe(true);
  });

  it('names the due day itself, also west of Greenwich', async () => {
    await scheduleNotifications();
    expect(schedule.mock.calls[0]![0].notifications[0].body).toContain('31 Mar 2027');
  });

  it('keeps an alert that is due today but not yet delivered', async () => {
    const today = planAlerts([nct], new Date(2027, 2, 31, 8)).at(-1)!;
    pending = [{ id: today.id }, { id: 99 }];
    vi.setSystemTime(new Date(2027, 2, 31, 9, 20));
    await scheduleNotifications();
    expect(cancel.mock.calls[0]![0].notifications).toEqual([{ id: 99 }]);
    expect(schedule).not.toHaveBeenCalled();
  });
});
