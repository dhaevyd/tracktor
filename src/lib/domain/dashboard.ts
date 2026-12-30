import { differenceInCalendarDays, parseISO } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

export type Tone = 'ok' | 'warn' | 'danger' | 'neutral';

export interface ExpiryStatus {
  kind: 'overdue' | 'today' | 'left';
  days: number;
  tone: Tone;
}

export interface ActivityItem {
  kind: 'fuel' | 'maintenance';
  date: Date;
  cost: number;
  fuelAmount: number | null;
  serviceCenter: string | null;
}

type DateValue = Date | string;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DUE_SOON_DAYS = 30;

/** The calendar day a stored value falls on, without shifting date-only values across time zones. */
export function toCalendarDay(value: DateValue, timeZone: string): Date {
  if (typeof value === 'string' && DATE_ONLY.test(value)) return parseISO(value);
  return toZonedTime(value, timeZone || 'UTC');
}

export function daysUntil(value: DateValue, now: Date, timeZone: string): number {
  return differenceInCalendarDays(
    toCalendarDay(value, timeZone),
    toZonedTime(now, timeZone || 'UTC')
  );
}

export function expiryStatus(days: number): ExpiryStatus {
  if (days < 0) return { kind: 'overdue', days: -days, tone: 'danger' };
  if (days === 0) return { kind: 'today', days: 0, tone: 'danger' };
  return { kind: 'left', days, tone: days <= DUE_SOON_DAYS ? 'warn' : 'ok' };
}

export function latestBy<T>(
  items: T[],
  date: (item: T) => DateValue,
  timeZone: string
): T | undefined {
  const time = (item: T) => toCalendarDay(date(item), timeZone).getTime();
  return [...items].sort((a, b) => time(b) - time(a))[0];
}

/** The policy covering furthest ahead: an open-ended one first, otherwise the latest end date. */
export function currentPolicy<T extends { endDate: DateValue | null; isCompleted: boolean }>(
  policies: T[],
  timeZone: string
): T | undefined {
  const open = policies.filter((policy) => !policy.isCompleted);
  return (
    open.find((policy) => !policy.endDate) ??
    latestBy(open, (policy) => policy.endDate as DateValue, timeZone)
  );
}

export function summariseSeries(values: (number | null)[], sum: boolean): number | null {
  const known = values.filter((value): value is number => value !== null);
  if (known.length === 0) return null;
  const total = known.reduce((acc, value) => acc + value, 0);
  return sum ? total : total / known.length;
}

export function hasHistoryFor(
  logs: { date: DateValue }[],
  periodStart: Date,
  timeZone: string
): boolean {
  return logs.some((log) => toCalendarDay(log.date, timeZone) <= periodStart);
}

export function niceStep(max: number, divisions: number): number {
  const raw = Math.max(max, 0.04) / divisions;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((step) => step >= raw)!;
}

export function recentActivity(
  fuelLogs: { date: DateValue; cost: number; fuelAmount: number | null }[],
  maintenanceLogs: { date: DateValue; cost: number; serviceCenter: string }[],
  limit: number,
  timeZone: string
): ActivityItem[] {
  return [
    ...fuelLogs.map((log) => ({
      kind: 'fuel' as const,
      date: toCalendarDay(log.date, timeZone),
      cost: log.cost,
      fuelAmount: log.fuelAmount,
      serviceCenter: null
    })),
    ...maintenanceLogs.map((log) => ({
      kind: 'maintenance' as const,
      date: toCalendarDay(log.date, timeZone),
      cost: log.cost,
      fuelAmount: null,
      serviceCenter: log.serviceCenter
    }))
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, limit);
}
