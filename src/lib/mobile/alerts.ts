/** When the phone should remind, at 9 in the morning. */
const DAYS_BEFORE: readonly number[] = [30, 7, 0];

export interface DueItem {
  key: string;
  title: string;
  vehicle: string;
  /** ISO date or date-time. */
  due: string;
  /** For something with its own pace. Otherwise 30 days before, 7 days before and on the day. */
  daysBefore?: readonly number[];
}

export interface Alert {
  id: number;
  key: string;
  daysBefore: number;
  title: string;
  vehicle: string;
  due: string;
  at: Date;
}

/** Android needs a positive 32-bit id that stays the same between runs. */
function idFor(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 1 || 1;
}

/** The calendar day of a stored value, at 9:00 local time. */
export function morningOf(due: string): Date | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(due);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(due);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(9, 0, 0, 0);
  return date;
}

export function planAlerts(items: DueItem[], now: Date, limit = 200): Alert[] {
  return items
    .flatMap((item) => {
      const day = morningOf(item.due);
      if (!day) return [];
      return (item.daysBefore ?? DAYS_BEFORE).map((daysBefore) => {
        const at = new Date(day);
        at.setDate(at.getDate() - daysBefore);
        return { ...item, daysBefore, at, id: idFor(`${item.key}:${item.due}:${daysBefore}`) };
      });
    })
    .filter((alert) => alert.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, limit);
}
