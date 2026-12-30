import type { Certificate, CertificateStatus } from '$lib/domain/certificates';
import { toCalendarDay, type Tone } from '$lib/domain/dashboard';
import { formatCalendarDay } from '$lib/helper/format.helper';
import * as m from '$lib/paraglide/messages';
import { configStore } from '$stores/config.svelte';

/** Labelled details for a certificate card, without the ones that were never filled in. */
export const facts = (pairs: [string, string | null | undefined][]): Certificate['facts'] =>
  pairs.flatMap(([label, value]) => (value ? [{ label, value }] : []));

export const certificateDate = (value: Date | string): string =>
  formatCalendarDay(toCalendarDay(value, configStore.configs.timezone));

export const certificateTerm = ({ start, end }: Pick<Certificate, 'start' | 'end'>): string =>
  end
    ? `${certificateDate(start)} – ${certificateDate(end)}`
    : m.certificate_since({ date: certificateDate(start) });

/** The one thing to know about a record: how long it still covers the vehicle. */
export function certificateHeadline(
  { kind, days }: CertificateStatus,
  start: Certificate['start']
): string {
  switch (kind) {
    case 'open-ended':
      return m.col_no_end_date();
    case 'upcoming':
      return m.certificate_starts({ date: certificateDate(start) });
    case 'today':
      return m.certificate_ends_today();
    case 'overdue':
      return days === 1 ? m.certificate_expired_yesterday() : m.certificate_expired_days({ days });
    case 'left':
      return days === 1 ? m.certificate_day_left() : m.certificate_days_left({ days });
  }
}

export const toneFill: Record<Tone, string> = {
  ok: 'bg-emerald-500',
  warn: 'bg-amber-500',
  danger: 'bg-rose-500',
  neutral: 'bg-muted-foreground/40'
};

export const toneBorder: Record<Tone, string> = {
  ok: 'border-border/70',
  warn: 'border-amber-500/50',
  danger: 'border-rose-500/50',
  neutral: 'border-border/70'
};

/** Darker than the headline shades, so small text stays readable on a tinted background. */
export const toneSmallText: Record<Tone, string> = {
  ok: 'text-emerald-800 dark:text-emerald-300',
  warn: 'text-amber-800 dark:text-amber-300',
  danger: 'text-rose-800 dark:text-rose-300',
  neutral: 'text-muted-foreground'
};
