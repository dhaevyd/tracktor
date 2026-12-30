<script lang="ts">
  import CalendarClock from '@lucide/svelte/icons/calendar-clock';
  import Check from '@lucide/svelte/icons/check';
  import X from '@lucide/svelte/icons/x';

  import CertificateDetails from '$appui/CertificateDetails.svelte';
  import CertificateDocument from '$appui/CertificateDocument.svelte';
  import CertificateList from '$appui/CertificateList.svelte';
  import { toneChip, toneText } from '$feature/overview/compliance-rows';
  import type { Certificate, CertificateStatus } from '$lib/domain/certificates';
  import { daysUntil, type Tone } from '$lib/domain/dashboard';
  import { latestNct, type Nct } from '$lib/domain/nct';
  import {
    certificateDate,
    certificateHeadline,
    facts,
    toneBorder,
    toneFill,
    toneSmallText
  } from '$lib/helper/certificate.helper';
  import { formatCurrency, formatDistance } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import { authStore } from '$stores/auth.svelte';
  import { configStore } from '$stores/config.svelte';
  import { nctStore } from '$stores/nct.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { Button } from '$ui/button';

  import { openBooking, openResult } from './nct-sheets';
  import NctContextMenu from './NctContextMenu.svelte';

  const RESULTS: Record<Nct['result'], { text: string; tone: Tone } | null> = {
    pass: { text: 'Pass', tone: 'ok' },
    fail: { text: 'Fail', tone: 'danger' },
    conditional: { text: 'Conditional pass', tone: 'warn' },
    not_recorded: null
  };

  const now = new Date();
  const latest = $derived(latestNct(nctStore.ncts));

  const records = $derived(
    nctStore.ncts.map((item): Certificate<Nct> => ({
      id: item.id!,
      source: item,
      start: item.testDate,
      end: item.expiryDate,
      isCompleted: item.renewalStatus === 'completed',
      isCurrent: item.id === latest?.id,
      // The form saves an empty cost as 0.
      cost: item.cost || null,
      facts: facts([
        [m.pollution_col_testing_center(), item.testCentre],
        [m.certificate_odometer(), item.odometer ? formatDistance(item.odometer) : null],
        [m.pollution_col_certificate_number(), item.certificateNumber]
      ]),
      notes: item.notes,
      attachment: item.attachmentPath
    }))
  );

  /** Pending and booked are set by the owner. The other two follow from the expiry date. */
  function stateOf({ source }: Certificate<Nct>, status: CertificateStatus) {
    if (source.renewalStatus === 'booked') {
      return { text: m.inspection_state_booked(), tone: 'ok' as const };
    }
    if (source.renewalStatus === 'pending') {
      return { text: m.inspection_state_pending(), tone: 'warn' as const };
    }
    if (status.kind === 'overdue') {
      return { text: m.inspection_state_expired(), tone: 'danger' as const };
    }
    return { text: m.inspection_state_active(), tone: 'ok' as const };
  }

  function nextTest(nct: Nct) {
    if (!nct.bookedDate) {
      const pending = nct.renewalStatus === 'pending';
      return {
        value: pending ? m.inspection_booking_pending() : m.inspection_not_booked(),
        fill: pending ? toneFill.warn : null,
        notes: []
      };
    }
    const days = daysUntil(nct.bookedDate, now, configStore.configs.timezone);
    const countdown =
      days < 0
        ? m.inspection_result_missing()
        : days === 0
          ? m.inspection_test_today()
          : days === 1
            ? m.inspection_test_tomorrow()
            : m.inspection_test_in_days({ days });
    return {
      value: certificateDate(nct.bookedDate),
      fill: days < 0 ? toneFill.warn : toneFill.ok,
      notes: [countdown, nct.bookedTime, nct.bookedCentre].filter((note) => note !== null)
    };
  }

  /** The one thing to do next, for the card itself. The menu has the rest. */
  function nextAction(nct: Nct, status: CertificateStatus) {
    if (!authStore.canChange(nct)) return null;
    if (nct.bookedDate) {
      return daysUntil(nct.bookedDate, now, configStore.configs.timezone) <= 0
        ? { label: m.inspection_record_result(), run: () => openResult(nct) }
        : null;
    }
    return nct.renewalStatus === 'pending' || status.tone === 'warn' || status.tone === 'danger'
      ? { label: m.inspection_book(), run: () => openBooking(nct) }
      : null;
  }

  /** From this test to the next one. */
  function steps({ source }: Certificate<Nct>, status: CertificateStatus) {
    const expired = status.kind === 'overdue';
    return [
      {
        label: m.inspection_tested(),
        value: certificateDate(source.testDate),
        fill: toneFill.ok,
        notes: [],
        icon: Check
      },
      {
        label: expired ? m.inspection_expired() : m.inspection_expires(),
        value: certificateDate(source.expiryDate),
        fill: status.tone === 'ok' ? null : toneFill[status.tone],
        notes: [],
        icon: expired ? X : CalendarClock
      },
      {
        label: m.inspection_next(),
        ...nextTest(source),
        icon: CalendarClock
      }
    ];
  }

  $effect(() => {
    if (vehicleStore.selectedId) nctStore.refreshNcts();
  });
</script>

{#snippet menu(nct: Nct, past = false)}
  <NctContextMenu {nct} {past} onaction={() => nctStore.refreshNcts()} />
{/snippet}

<CertificateList
  name="nct"
  {records}
  loading={nctStore.processing}
  error={nctStore.error}
  pastTitle={m.inspection_past()}
>
  {#snippet card(record, status)}
    {@const result = RESULTS[record.source.result]}
    {@const plan = steps(record, status)}
    {@const state = stateOf(record, status)}
    {@const action = nextAction(record.source, status)}
    <article
      id="nct-item-{record.id}"
      class={['nct-item bg-card space-y-6 rounded-xl border p-5', toneBorder[status.tone]]}
    >
      <div class="space-y-2">
        <div class="flex items-center justify-end gap-3">
          <span
            class={[
              'me-auto rounded-md px-2 py-0.5 text-xs font-medium',
              toneChip[state.tone],
              toneSmallText[state.tone]
            ]}
          >
            {state.text}
          </span>
          {#if result}
            <!-- The stamp on the report -->
            <span
              class={[
                '-rotate-6 rounded-md border-2 border-current px-3 py-1 text-sm font-semibold tracking-wider uppercase',
                toneText[result.tone]
              ]}
            >
              {result.text}
            </span>
          {/if}
          {@render menu(record.source)}
        </div>
        <h3
          class={[
            'text-2xl leading-tight font-semibold tracking-tight tabular-nums',
            toneText[status.tone]
          ]}
        >
          {certificateHeadline(status, record.start)}
        </h3>
      </div>

      <!-- Down the card on a phone, across it when there is room. -->
      <ol class="sm:grid sm:grid-cols-3">
        {#each plan as step, i (step.label)}
          {@const Icon = step.icon}
          <li class="flex gap-3 sm:block">
            <div class="flex flex-col items-center sm:flex-row">
              <span
                class={[
                  'flex size-8 shrink-0 items-center justify-center rounded-full',
                  step.fill
                    ? [step.fill, 'text-white']
                    : 'text-muted-foreground border-border border-2 border-dashed'
                ]}
              >
                <Icon class="size-4" aria-hidden="true" />
              </span>
              {#if i < plan.length - 1}
                <span
                  class={[
                    'my-1 w-0.5 flex-1 rounded-full sm:mx-2 sm:my-0 sm:h-0.5 sm:w-auto',
                    plan[i + 1]!.fill ?? 'bg-border'
                  ]}
                ></span>
              {/if}
            </div>
            <div class={['min-w-0 sm:mt-2 sm:pe-2 sm:pb-0', i < plan.length - 1 && 'pb-4']}>
              <p class="text-muted-foreground text-xs">{step.label}</p>
              <p class="text-sm font-medium tabular-nums">{step.value}</p>
              {#each step.notes as note (note)}
                <p class="text-muted-foreground text-xs break-words tabular-nums">{note}</p>
              {/each}
            </div>
          </li>
        {/each}
      </ol>

      {#if action}
        <Button class="w-full sm:w-auto" onclick={action.run}>{action.label}</Button>
      {/if}

      <CertificateDetails {record} />
    </article>
  {/snippet}

  {#snippet past(items)}
    <ol>
      {#each items as record, i (record.id)}
        {@const result = RESULTS[record.source.result]}
        <li id="nct-item-{record.id}" class="nct-item text-muted-foreground flex gap-3 text-sm">
          <div class="flex flex-col items-center">
            <span
              class="bg-muted my-1 flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              {#if record.source.result === 'fail'}
                <X class="size-4" aria-hidden="true" />
              {:else}
                <Check class="size-4" aria-hidden="true" />
              {/if}
            </span>
            {#if i < items.length - 1}<span class="bg-border w-0.5 flex-1"></span>{/if}
          </div>
          <div class="min-w-0 flex-1 space-y-0.5 pt-1 pb-4">
            <p class="text-foreground font-medium tabular-nums">
              {certificateDate(record.start)}{result ? ` · ${result.text}` : ''}
            </p>
            <p class="text-xs break-words tabular-nums">
              {[
                ...(record.source.result === 'fail'
                  ? []
                  : [m.certificate_valid_until({ date: certificateDate(record.end!) })]),
                ...record.facts.map((fact) => fact.value),
                ...(record.cost ? [formatCurrency(record.cost)] : [])
              ].join(' · ')}
            </p>
            {#if record.notes}<p class="text-xs break-words">{record.notes}</p>{/if}
            <CertificateDocument fileName={record.attachment} />
          </div>
          {@render menu(record.source, true)}
        </li>
      {/each}
    </ol>
  {/snippet}
</CertificateList>
