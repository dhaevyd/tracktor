<script lang="ts">
  import { goto } from '$app/navigation';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import * as m from '$lib/paraglide/messages';
  import { toneChip, toneText, type ComplianceRow } from './compliance-rows';

  let { rows }: { rows: ComplianceRow[] } = $props();
</script>

{#if rows.length}
  <section class="bg-card rounded-xl border p-4">
    <h3 class="text-sm font-semibold">{m.dashboard_compliance()}</h3>
    <div class="divide-border/60 mt-2 divide-y">
      {#each rows as row (row.href)}
        {@const Icon = row.icon}
        <button
          type="button"
          class="group flex w-full cursor-pointer items-center gap-3 py-2.5 text-start"
          onclick={() => void goto(row.href, { reset: false })}
        >
          <span
            class={`flex size-9 shrink-0 items-center justify-center rounded-lg ${toneChip[row.tone]} ${toneText[row.tone]}`}
          >
            <Icon class="size-4" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="text-foreground block truncate text-sm font-medium">{row.label}</span>
            <span class="text-muted-foreground block truncate text-xs">{row.detail}</span>
          </span>
          <span class={`shrink-0 text-xs font-semibold tabular-nums ${toneText[row.tone]}`}>
            {row.value}
          </span>
          <ChevronRight
            class="text-muted-foreground/40 group-hover:text-foreground size-4 rtl:rotate-180"
          />
        </button>
      {/each}
    </div>
  </section>
{/if}
