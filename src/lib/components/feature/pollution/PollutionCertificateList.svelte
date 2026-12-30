<script lang="ts">
  import Leaf from '@lucide/svelte/icons/leaf';

  import CertificateDetails from '$appui/CertificateDetails.svelte';
  import CertificateDocument from '$appui/CertificateDocument.svelte';
  import CertificateList from '$appui/CertificateList.svelte';
  import { toneChip } from '$feature/overview/compliance-rows';
  import type { Certificate } from '$lib/domain/certificates';
  import type { PollutionCertificate } from '$lib/domain/pucc';
  import {
    certificateHeadline,
    certificateTerm,
    facts,
    toneFill,
    toneSmallText
  } from '$lib/helper/certificate.helper';
  import { formatDate } from '$lib/helper/format.helper';
  import { getNextDueDate } from '$lib/helper/recurrence.helper';
  import * as m from '$lib/paraglide/messages';
  import { puccStore } from '$stores/pucc.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  import PuccContextMenu from './PuccContextMenu.svelte';

  /** The gauge, in twelfths of the term like the months of a year. */
  const SEGMENTS = 12;

  /** Only for certificates that renew by themselves; otherwise the end date already says it. */
  function nextDue(pucc: PollutionCertificate): string | null {
    const base = pucc.expiryDate ?? pucc.issueDate;
    if (pucc.isCompleted || !base) return null;
    if (pucc.recurrenceType !== 'yearly' && pucc.recurrenceType !== 'monthly') return null;
    const next = getNextDueDate(new Date(base), pucc.recurrenceType, pucc.recurrenceInterval);
    return next && formatDate(next);
  }

  const records = $derived(
    (puccStore.pollutionCerts ?? []).map((item): Certificate<PollutionCertificate> => ({
      id: item.id!,
      source: item,
      start: item.issueDate,
      end: item.expiryDate,
      isCompleted: item.isCompleted,
      facts: facts([
        [m.pollution_col_certificate_number(), item.certificateNumber],
        [m.pollution_col_testing_center(), item.testingCenter],
        [m.pollution_col_next_due(), nextDue(item)]
      ]),
      notes: item.notes,
      attachment: item.attachment
    }))
  );

  $effect(() => {
    if (vehicleStore.selectedId) puccStore.refreshPuccs();
  });
</script>

{#snippet menu(pucc: PollutionCertificate)}
  <PuccContextMenu {pucc} onaction={() => puccStore.refreshPuccs()} />
{/snippet}

<CertificateList
  name="pollution-certificate"
  {records}
  loading={puccStore.processing}
  error={puccStore.error}
>
  {#snippet card(record, status, used)}
    {@const left = Math.ceil(((100 - used) / 100) * SEGMENTS)}
    <article
      id="pollution-certificate-item-{record.id}"
      class={[
        'pollution-certificate-item relative overflow-hidden rounded-xl p-5',
        toneChip[status.tone]
      ]}
    >
      <Leaf
        aria-hidden="true"
        class={[
          'pointer-events-none absolute -end-6 -bottom-8 size-44 opacity-10',
          toneSmallText[status.tone]
        ]}
      />
      <div class="relative space-y-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3
              class={[
                'text-2xl leading-tight font-semibold tracking-tight tabular-nums',
                toneSmallText[status.tone]
              ]}
            >
              {certificateHeadline(status, record.start)}
            </h3>
            <p class="mt-1 text-sm tabular-nums">{certificateTerm(record)}</p>
          </div>
          {@render menu(record.source)}
        </div>
        <div class="flex gap-1" aria-hidden="true">
          {#each { length: SEGMENTS }, i (i)}
            <span
              class={[
                'h-6 flex-1 rounded-sm',
                i < left ? toneFill[status.tone] : 'bg-foreground/10'
              ]}
            ></span>
          {/each}
        </div>
        <CertificateDetails {record} />
      </div>
    </article>
  {/snippet}

  {#snippet past(items)}
    <ul class="divide-border divide-y">
      {#each items as record (record.id)}
        <li
          id="pollution-certificate-item-{record.id}"
          class="pollution-certificate-item text-muted-foreground flex items-start gap-3 py-3 text-sm"
        >
          <Leaf class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div class="min-w-0 flex-1 space-y-0.5">
            <p class="tabular-nums">{certificateTerm(record)}</p>
            <p class="text-xs break-words">
              {[
                record.isCompleted ? m.record_completed() : m.certificate_ended(),
                ...record.facts.map((fact) => fact.value)
              ].join(' · ')}
            </p>
            {#if record.notes}<p class="text-xs break-words">{record.notes}</p>{/if}
            <CertificateDocument fileName={record.attachment} />
          </div>
          {@render menu(record.source)}
        </li>
      {/each}
    </ul>
  {/snippet}
</CertificateList>
