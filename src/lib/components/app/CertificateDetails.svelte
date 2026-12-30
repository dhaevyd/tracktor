<script lang="ts">
  import CertificateDocument from '$appui/CertificateDocument.svelte';
  import type { Certificate } from '$lib/domain/certificates';
  import { formatCurrency } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';

  let { record }: { record: Pick<Certificate, 'cost' | 'facts' | 'attachment' | 'notes'> } =
    $props();
</script>

{#if record.cost != null || record.facts.length > 0 || record.attachment}
  <dl class="flex flex-wrap items-end gap-x-8 gap-y-3 text-sm">
    {#if record.cost != null}
      <div>
        <dt class="text-muted-foreground text-xs">{m.insurance_col_cost()}</dt>
        <dd class="font-semibold tabular-nums">{formatCurrency(record.cost)}</dd>
      </div>
    {/if}
    {#each record.facts as fact (fact.label)}
      <div class="max-w-full min-w-0">
        <dt class="text-muted-foreground text-xs">{fact.label}</dt>
        <dd class="truncate tabular-nums" title={fact.value}>{fact.value}</dd>
      </div>
    {/each}
    {#if record.attachment}
      <div>
        <dt class="sr-only">{m.col_attachment()}</dt>
        <dd><CertificateDocument fileName={record.attachment} /></dd>
      </div>
    {/if}
  </dl>
{/if}
{#if record.notes}
  <p class="text-muted-foreground mt-3 max-w-prose text-sm break-words">{record.notes}</p>
{/if}
