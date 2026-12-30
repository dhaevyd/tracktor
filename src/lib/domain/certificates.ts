import { daysUntil, expiryStatus, toCalendarDay, type Tone } from './dashboard';

type DateValue = Date | string;

/** What road tax, insurance, inspection and pollution records have in common on screen. */
export interface Certificate<T = unknown> {
  id: string;
  /** The record itself, for what only its own kind has. */
  source: T;
  start: DateValue;
  /** Null when it runs until further notice. */
  end: DateValue | null;
  isCompleted: boolean;
  /** For kinds that work out themselves which record counts, so its dates don't decide. */
  isCurrent?: boolean;
  cost?: number | null;
  facts: { label: string; value: string }[];
  notes?: string | null;
  attachment?: string | null;
}

export type CertificateStatus =
  { kind: 'open-ended' | 'upcoming'; days: number; tone: Tone } | ReturnType<typeof expiryStatus>;

export function certificateStatus(
  { start, end }: Pick<Certificate, 'start' | 'end'>,
  now: Date,
  timeZone: string
): CertificateStatus {
  const startsIn = daysUntil(start, now, timeZone);
  if (startsIn > 0) return { kind: 'upcoming', days: startsIn, tone: 'neutral' };
  if (!end) return { kind: 'open-ended', days: 0, tone: 'ok' };
  return expiryStatus(daysUntil(end, now, timeZone));
}

/**
 * What still matters, and what is history: completed records, and expired ones a later record
 * has replaced. An expired record with nothing after it is still open: it needs renewing.
 */
export function splitCertificates<T extends Pick<Certificate, 'end' | 'isCompleted' | 'isCurrent'>>(
  records: T[],
  now: Date,
  timeZone: string
): { open: T[]; past: T[] } {
  const endOf = ({ end }: T) => (end ? toCalendarDay(end, timeZone).getTime() : Infinity);
  const sorted = records.toSorted((a, b) => (endOf(a) === endOf(b) ? 0 : endOf(b) - endOf(a)));
  const isPast = (record: T) =>
    record.isCompleted ||
    (record.isCurrent === undefined
      ? !!record.end &&
        daysUntil(record.end, now, timeZone) < 0 &&
        endOf(record) < endOf(sorted[0]!)
      : !record.isCurrent);
  return {
    open: sorted.filter((record) => !isPast(record)),
    past: sorted.filter(isPast)
  };
}

/** How much of the term is used up, in percent. The last day itself is still covered. */
export function usedShare(start: DateValue, end: DateValue, now: Date, timeZone: string): number {
  const left = daysUntil(end, now, timeZone) + 1;
  const used = -daysUntil(start, now, timeZone);
  if (left <= 0) return 100;
  return used <= 0 ? 0 : Math.round((used / (used + left)) * 100);
}
