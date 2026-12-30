import { LocalNotifications } from '@capacitor/local-notifications';
import { format } from 'date-fns';
import * as m from '$lib/paraglide/messages';
import { morningOf, planAlerts } from './alerts';
import { collectDue } from './backend/due';

export async function notificationsAllowed(): Promise<boolean> {
  return (await LocalNotifications.checkPermissions()).display === 'granted';
}

export async function askForNotifications(): Promise<boolean> {
  const allowed = (await LocalNotifications.requestPermissions()).display === 'granted';
  if (allowed) await scheduleNotifications();
  return allowed;
}

/** Replaces everything scheduled with what the records say now. */
export async function scheduleNotifications(): Promise<void> {
  if (!(await notificationsAllowed())) return;
  const items = await collectDue({
    insurance: m.nav_insurance(),
    roadTax: m.nav_road_tax(),
    pollution: m.nav_pollution(),
    reminder: m.nav_reminders(),
    nctTest: (name, details) =>
      details ? m.inspection_test_at({ name, details }) : m.inspection_test({ name })
  });
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const plan = planAlerts(items, today);
  // Alarms are not exact: one due earlier today may still be on its way, so it is left alone.
  const onTheWay = new Set(plan.filter((alert) => alert.at <= now).map((alert) => alert.id));
  const { notifications: pending } = await LocalNotifications.getPending();
  const stale = pending.filter((one) => !onTheWay.has(one.id));
  if (stale.length) await LocalNotifications.cancel({ notifications: stale });
  const alerts = plan.filter((alert) => alert.at > now);
  if (!alerts.length) return;
  await LocalNotifications.schedule({
    notifications: alerts.map((alert) => ({
      id: alert.id,
      title: alert.title,
      body:
        alert.daysBefore === 0
          ? `${alert.vehicle} · ${m.phone_due_today()}`
          : `${alert.vehicle} · ${m.phone_due_on({ date: format(morningOf(alert.due)!, 'd MMM yyyy') })}`,
      // A reminder is for a day, not a second: exact alarms need a permission we do not ask for.
      isExactNotification: false,
      schedule: { at: alert.at, allowWhileIdle: true }
    }))
  });
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function scheduleSoon(): void {
  clearTimeout(timer);
  timer = setTimeout(() => scheduleNotifications().catch(console.error), 1500);
}
