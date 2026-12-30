import type { Component } from 'svelte';
import Shield from '@lucide/svelte/icons/shield';
import ReceiptText from '@lucide/svelte/icons/receipt-text';
import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
import CircleGauge from '@lucide/svelte/icons/circle-gauge';
import Leaf from '@lucide/svelte/icons/leaf';
import Bell from '@lucide/svelte/icons/bell';

import {
  currentPolicy,
  daysUntil,
  expiryStatus,
  latestBy,
  toCalendarDay,
  type Tone
} from '$lib/domain/dashboard';
import { latestNct } from '$lib/domain/nct';
import { isTabOn } from '$lib/helper/feature.helper';
import { formatCalendarDay } from '$lib/helper/format.helper';
import * as m from '$lib/paraglide/messages';
import { configStore } from '$stores/config.svelte';
import { insuranceStore } from '$stores/insurance.svelte';
import { nctStore } from '$stores/nct.svelte';
import { puccStore } from '$stores/pucc.svelte';
import { reminderStore } from '$stores/reminder.svelte';
import { roadTaxStore } from '$stores/road-tax.svelte';
import { tyreStore } from '$stores/tyre.svelte';
import { vehicleStore } from '$stores/vehicle.svelte';

export interface ComplianceRow {
  label: string;
  detail: string;
  value: string;
  tone: Tone;
  /** Days until the date that matters, negative once it has passed. */
  due?: number;
  href: string;
  icon: Component;
}

type Status = Pick<ComplianceRow, 'value' | 'tone' | 'detail' | 'due'>;

interface Source {
  loadedFor?: string;
  error?: string;
}

/** Only computes a status once the data for the selected vehicle has arrived. */
function whenLoaded(source: Source, status: () => Status): Status {
  if (source.error) return { value: m.dashboard_unavailable(), tone: 'neutral', detail: '' };
  if (source.loadedFor !== vehicleStore.selectedId) {
    return { value: '…', tone: 'neutral', detail: m.dashboard_loading() };
  }
  return status();
}

const notSet = (): Status => ({
  value: m.dashboard_not_set(),
  tone: 'neutral',
  detail: m.dashboard_nothing_logged()
});

export function buildComplianceRows(now: Date): ComplianceRow[] {
  const cfg = configStore.configs;
  const zone = cfg.timezone;
  const date = (value: Date | string) => formatCalendarDay(toCalendarDay(value, zone));

  const expiry = (value: Date | string) => {
    const due = daysUntil(value, now, zone);
    const status = expiryStatus(due);
    const text = {
      overdue: () => m.dashboard_overdue({ days: status.days }),
      today: () => m.dashboard_due_today(),
      left: () => m.dashboard_days_left({ days: status.days })
    }[status.kind]();
    return { value: text, tone: status.tone, due };
  };
  const expires = (value: Date | string): Status => {
    const message = daysUntil(value, now, zone) < 0 ? m.dashboard_expired : m.dashboard_expires;
    return { ...expiry(value), detail: message({ date: date(value) }) };
  };

  const rows: ComplianceRow[] = [];

  if (isTabOn('featureInsurance')) {
    rows.push({
      label: m.nav_insurance(),
      href: '/dashboard/insurance',
      icon: Shield,
      ...whenLoaded(insuranceStore, () => {
        const policy = currentPolicy(insuranceStore.insurances ?? [], zone);
        if (!policy) return notSet();
        if (!policy.endDate) {
          return { value: m.dashboard_active(), tone: 'ok', detail: policy.provider };
        }
        return {
          ...expiry(policy.endDate),
          detail: `${policy.provider} · ${date(policy.endDate)}`
        };
      })
    });
  }

  if (isTabOn('featureRoadTax')) {
    rows.push({
      label: m.nav_road_tax(),
      href: '/dashboard/road-tax',
      icon: ReceiptText,
      ...whenLoaded(roadTaxStore, () => {
        const open = roadTaxStore.roadTaxes.filter((item) => !item.isCompleted);
        const tax = latestBy(open, (item) => item.expiryDate, zone);
        return tax ? expires(tax.expiryDate) : notSet();
      })
    });
  }

  if (isTabOn('featureNct')) {
    rows.push({
      label: cfg.inspectionName,
      href: '/dashboard/nct',
      icon: ClipboardCheck,
      ...whenLoaded(nctStore, () => {
        const nct = latestNct(nctStore.ncts);
        if (!nct || nct.renewalStatus === 'completed') return notSet();
        const status = expires(nct.expiryDate);
        if (nct.bookedDate) {
          const test = date(nct.bookedDate) + (nct.bookedTime ? `, ${nct.bookedTime}` : '');
          const missed = daysUntil(nct.bookedDate, now, zone) < 0;
          return {
            ...status,
            value: missed ? m.inspection_result_missing() : m.inspection_state_booked(),
            tone: missed || daysUntil(nct.expiryDate, now, zone) < 0 ? 'warn' : 'ok',
            detail: `${test} · ${status.detail}`
          };
        }
        if (nct.renewalStatus !== 'pending') return status;
        return {
          ...status,
          value: m.record_booking_pending(),
          tone: 'warn',
          detail: `${status.value} · ${status.detail}`
        };
      })
    });
  }

  if (isTabOn('featurePucc')) {
    rows.push({
      label: m.nav_pollution(),
      href: '/dashboard/pollution',
      icon: Leaf,
      ...whenLoaded(puccStore, () => {
        const open = (puccStore.pollutionCerts ?? []).filter((item) => !item.isCompleted);
        if (open.length === 0) return notSet();
        const dated = open.filter((item) => item.expiryDate);
        const latest = latestBy(dated, (item) => item.expiryDate!, zone);
        if (latest) return expires(latest.expiryDate!);
        return { value: m.dashboard_active(), tone: 'ok', detail: open[0]!.testingCenter };
      })
    });
  }

  if (cfg.featureTyreHealth) {
    rows.push({
      label: m.nav_tyre_health(),
      href: '/dashboard/tyres',
      icon: CircleGauge,
      ...whenLoaded(tyreStore, () => {
        const tyres = tyreStore.activeTyres;
        if (tyres.length === 0) return notSet();
        const bad = tyres.filter(
          (tyre) => tyre.condition === 'unsafe' || tyre.condition === 'replace_soon'
        ).length;
        const watch = tyres.filter((tyre) => tyre.condition === 'monitor').length;
        const detail = m.dashboard_active_tyres({ count: tyres.length });
        if (bad) return { value: m.dashboard_to_replace({ count: bad }), tone: 'danger', detail };
        if (watch) return { value: m.dashboard_to_watch({ count: watch }), tone: 'warn', detail };
        return { value: m.dashboard_all_good(), tone: 'ok', detail };
      })
    });
  }

  if (cfg.featureReminders) {
    rows.push({
      label: m.nav_reminders(),
      href: '/dashboard/reminders',
      icon: Bell,
      ...whenLoaded(reminderStore, () => {
        const pending = (reminderStore.reminders ?? []).filter((item) => !item.isCompleted);
        const next = pending[0];
        if (!next) {
          return { value: m.dashboard_all_clear(), tone: 'ok', detail: m.dashboard_no_tasks() };
        }
        return {
          ...expiry(next.dueDate),
          detail: m.dashboard_pending_next({ count: pending.length, date: date(next.dueDate) })
        };
      })
    });
  }

  return rows;
}

/** What needs attention, most urgent first: overdue, then due today, then by what comes next. */
export function mostUrgent(rows: ComplianceRow[]): ComplianceRow[] {
  const rank = ({ tone, due = 0 }: ComplianceRow) => (tone === 'danger' ? 0 : due < 0 ? 1 : 2);
  return rows
    .filter((row) => row.tone === 'danger' || row.tone === 'warn')
    .sort((a, b) => rank(a) - rank(b) || (a.due ?? 0) - (b.due ?? 0));
}

export const toneText: Record<Tone, string> = {
  ok: 'text-emerald-600 dark:text-emerald-400',
  warn: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
  neutral: 'text-muted-foreground'
};

export const toneChip: Record<Tone, string> = {
  ok: 'bg-emerald-500/10',
  warn: 'bg-amber-500/10',
  danger: 'bg-rose-500/10',
  neutral: 'bg-muted'
};
