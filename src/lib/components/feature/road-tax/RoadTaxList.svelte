<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import History from '@lucide/svelte/icons/history';

  import CertificateDetails from '$appui/CertificateDetails.svelte';
  import CertificateDocument from '$appui/CertificateDocument.svelte';
  import CertificateList from '$appui/CertificateList.svelte';
  import type { Certificate } from '$lib/domain/certificates';
  import type { RoadTax } from '$lib/domain/road-tax';
  import {
    certificateDate,
    certificateTerm,
    facts,
    toneBorder
  } from '$lib/helper/certificate.helper';
  import { formatCurrency } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import { roadTaxStore } from '$stores/road-tax.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  import RoadTaxContextMenu from './RoadTaxContextMenu.svelte';
  import TaxDisc from './TaxDisc.svelte';

  const records = $derived(
    roadTaxStore.roadTaxes.map((item): Certificate<RoadTax> => ({
      id: item.id!,
      source: item,
      start: item.renewalDate,
      end: item.expiryDate,
      isCompleted: item.isCompleted,
      cost: item.amountPaid,
      facts: facts([
        [m.certificate_payment_method(), item.paymentMethod],
        [m.certificate_reference(), item.referenceNumber]
      ]),
      notes: item.notes,
      attachment: item.attachmentPath
    }))
  );

  $effect(() => {
    if (vehicleStore.selectedId) roadTaxStore.refreshRoadTaxes();
  });
</script>

{#snippet menu(roadTax: RoadTax)}
  <RoadTaxContextMenu {roadTax} onaction={() => roadTaxStore.refreshRoadTaxes()} />
{/snippet}

<CertificateList
  name="road-tax"
  {records}
  loading={roadTaxStore.processing}
  error={roadTaxStore.error}
  pastTitle={m.road_tax_past()}
>
  {#snippet card(record, status, used)}
    <article
      id="road-tax-item-{record.id}"
      class={[
        'road-tax-item bg-card relative flex flex-col items-center gap-6 rounded-xl border p-5 sm:flex-row sm:gap-8',
        toneBorder[status.tone]
      ]}
    >
      <TaxDisc {status} {used} />
      <div class="w-full min-w-0 flex-1 space-y-4">
        <div class="sm:pe-10">
          <h3 class="text-base font-semibold tabular-nums">
            {status.kind === 'overdue'
              ? m.certificate_expired_on({ date: certificateDate(record.end!) })
              : m.certificate_valid_until({ date: certificateDate(record.end!) })}
          </h3>
          <p class="text-muted-foreground text-sm tabular-nums">
            {(status.kind === 'upcoming' ? m.certificate_starts : m.certificate_since)({
              date: certificateDate(record.start)
            })}
          </p>
        </div>
        <CertificateDetails {record} />
      </div>
      <div class="absolute end-3 top-3">{@render menu(record.source)}</div>
    </article>
  {/snippet}

  {#snippet past(items)}
    <ul class="grid grid-cols-1 gap-x-8 gap-y-2 md:grid-cols-2">
      {#each items as record (record.id)}
        <li
          id="road-tax-item-{record.id}"
          class="road-tax-item text-muted-foreground flex items-center gap-3 py-2 text-sm"
        >
          <span
            class="border-border flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-dashed"
          >
            {#if record.isCompleted}
              <Check class="size-5" aria-hidden="true" />
            {:else}
              <History class="size-5" aria-hidden="true" />
            {/if}
          </span>
          <div class="min-w-0 flex-1 space-y-0.5">
            <p class="tabular-nums">{certificateTerm(record)}</p>
            <p class="truncate text-xs tabular-nums">
              {[
                record.isCompleted ? m.record_completed() : m.certificate_ended(),
                formatCurrency(record.cost ?? 0),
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
