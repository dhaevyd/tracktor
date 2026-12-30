import { parseDate } from '$lib/helper/format.helper';

/**
 * Today as yyyy-mm-dd. A server cannot know the visitor's time zone, so there it is the latest day it
 * can be anywhere: nobody is refused a date that is today for them.
 */
export function latestToday(now = new Date()): string {
  if (typeof window === 'undefined') {
    return new Date(now.getTime() + 14 * 3_600_000).toISOString().slice(0, 10);
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Both as yyyy-mm-dd. True while either is missing, which has its own message. */
export const endsAfter = (start: string, end: string): boolean => !start || !end || end > start;

/** For forms whose dates are written in the user's own format. */
export const isWrittenDate = (value: string | null | undefined): value is string =>
  !!value && !Number.isNaN(parseDate(value).getTime());

/** Whether a fixed end date is there and comes after the start. Open-ended records have none. */
export function endProblem(
  start: string,
  end: string | null | undefined,
  recurrenceType: string
): 'missing' | 'before-start' | null {
  if (recurrenceType !== 'none') return null;
  if (!isWrittenDate(end)) return 'missing';
  return parseDate(end) > parseDate(start) ? null : 'before-start';
}
