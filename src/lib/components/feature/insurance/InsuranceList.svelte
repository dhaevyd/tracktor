<script lang="ts">
  import Shield from '@lucide/svelte/icons/shield';
  import ShieldAlert from '@lucide/svelte/icons/shield-alert';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';

  import CertificateDetails from '$appui/CertificateDetails.svelte';
  import CertificateDocument from '$appui/CertificateDocument.svelte';
  import CertificateList from '$appui/CertificateList.svelte';
  import { toneChip } from '$feature/overview/compliance-rows';
  import type { Certificate } from '$lib/domain/certificates';
  import type { Insurance } from '$lib/domain/insurance';
  import {
    certificateDate,
    certificateHeadline,
    certificateTerm,
    facts,
    toneBorder,
    toneFill,
    toneSmallText
  } from '$lib/helper/certificate.helper';
  import { formatCurrency } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import { insuranceStore } from '$stores/insurance.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  import InsuranceContextMenu from './InsuranceContextMenu.svelte';

  const records = $derived(
    (insuranceStore.insurances ?? []).map((item): Certificate<Insurance> => ({
      id: item.id!,
      source: item,
      start: item.startDate,
      end: item.endDate,
      isCompleted: item.isCompleted,
      cost: item.cost,
      facts: facts([[m.insurance_col_policy_number(), item.policyNumber]]),
      notes: item.notes,
      attachment: item.attachment
    }))
  );

  const dearest = $derived(Math.max(...records.map((record) => record.cost ?? 0)));

  /** How the price moved since the policy before this one. */
  function priceChange({ source }: Certificate<Insurance>): string | null {
    const start = (item: Insurance) => new Date(item.startDate).getTime();
    const last = (insuranceStore.insurances ?? [])
      .filter((item) => start(item) < start(source))
      .toSorted((a, b) => start(b) - start(a))[0];
    if (!last) return null;
    const change = source.cost - last.cost;
    const amount = formatCurrency(Math.abs(change));
    if (Math.abs(change) < 0.005) return m.insurance_same_as_last();
    return change < 0
      ? m.insurance_less_than_last({ amount })
      : m.insurance_more_than_last({ amount });
  }

  $effect(() => {
    if (vehicleStore.selectedId) insuranceStore.refreshInsurances();
  });
</script>

{#snippet menu(insurance: Insurance)}
  <InsuranceContextMenu {insurance} onaction={() => insuranceStore.refreshInsurances()} />
{/snippet}

<CertificateList
  name="insurance"
  {records}
  loading={insuranceStore.processing}
  error={insuranceStore.error}
  pastTitle={m.insurance_past_prices()}
>
  {#snippet card(record, status, used)}
    {@const change = priceChange(record)}
    {@const Icon =
      status.tone === 'ok' ? ShieldCheck : status.tone === 'neutral' ? Shield : ShieldAlert}
    <article
      id="insurance-item-{record.id}"
      class={['insurance-item bg-card overflow-hidden rounded-xl border', toneBorder[status.tone]]}
    >
      <div
        class={[
          'flex items-center gap-2 py-2 ps-5 pe-3 text-sm font-medium',
          toneChip[status.tone],
          toneSmallText[status.tone]
        ]}
      >
        <Icon class="size-4 shrink-0" />
        <span class="flex-1 tabular-nums">{certificateHeadline(status, record.start)}</span>
        {@render menu(record.source)}
      </div>

      <div class="space-y-6 p-5">
        <h3
          class="truncate text-2xl leading-tight font-semibold tracking-tight"
          title={record.source.provider}
        >
          {record.source.provider}
        </h3>

        {#if record.end}
          <div class="pt-5">
            <div class="bg-muted relative h-1 rounded-full">
              <div
                class={['h-full rounded-full', toneFill[status.tone]]}
                style:width="{used}%"
              ></div>
              {#if status.kind === 'left' || status.kind === 'today'}
                <!-- Kept off the edges, so the word never leaves the card. -->
                <span
                  class="absolute bottom-3 -translate-x-1/2 text-xs font-medium"
                  style:left="clamp(1.25rem, {used}%, calc(100% - 1.25rem))"
                >
                  {m.insurance_today()}
                </span>
                <span
                  class={[
                    'border-card absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                    toneFill[status.tone]
                  ]}
                  style:left="{used}%"
                ></span>
              {/if}
            </div>
            <div class="text-muted-foreground mt-3 flex justify-between text-sm tabular-nums">
              <span>{certificateDate(record.start)}</span>
              <span>{certificateDate(record.end)}</span>
            </div>
          </div>
        {:else}
          <p class="text-muted-foreground text-sm tabular-nums">{certificateTerm(record)}</p>
        {/if}

        <div>
          <CertificateDetails {record} />
          {#if change}
            <p class="text-muted-foreground mt-3 text-sm tabular-nums">{change}</p>
          {/if}
        </div>
      </div>
    </article>
  {/snippet}

  {#snippet past(items)}
    <ul class="space-y-1">
      {#each items as record (record.id)}
        <li
          id="insurance-item-{record.id}"
          class="insurance-item text-muted-foreground flex items-center gap-3 py-2 text-sm"
        >
          <div class="min-w-0 flex-1 space-y-1.5">
            <p class="flex justify-between gap-3">
              <span class="min-w-0 truncate" title={record.source.provider}>
                {record.source.provider}
              </span>
              <span class="text-foreground font-medium tabular-nums">
                {formatCurrency(record.cost ?? 0)}
              </span>
            </p>
            <div class="bg-muted h-2 rounded-full" aria-hidden="true">
              <div
                class="bg-muted-foreground/40 h-full rounded-full"
                style:width="{((record.cost ?? 0) / dearest) * 100}%"
              ></div>
            </div>
            <p class="text-xs break-words tabular-nums">
              {[
                record.isCompleted ? m.record_completed() : m.certificate_ended(),
                certificateTerm(record),
                record.source.policyNumber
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
