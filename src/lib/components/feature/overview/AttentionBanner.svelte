<script lang="ts">
  import { goto } from '$app/navigation';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import * as m from '$lib/paraglide/messages';
  import { authStore } from '$stores/auth.svelte';
  import { mostUrgent, toneText, type ComplianceRow } from './compliance-rows';

  let { rows }: { rows: ComplianceRow[] } = $props();

  const urgent = $derived(mostUrgent(rows));
  const item = $derived(urgent[0]);
</script>

{#if item}
  <div
    class={`flex items-center gap-3 rounded-xl border px-4 py-3 max-[380px]:flex-wrap ${item.tone === 'danger' ? 'border-rose-500/30 bg-rose-500/10' : 'border-amber-500/30 bg-amber-500/10'}`}
  >
    <TriangleAlert class={`size-5 shrink-0 ${toneText[item.tone]}`} />
    <p class="text-foreground min-w-0 flex-1 text-sm max-[380px]:basis-[70%]">
      <span class="me-2 font-semibold">{item.label}: {item.value}</span>
      <span class="text-muted-foreground">
        {item.detail}{urgent.length > 1
          ? ` · ${m.dashboard_more_attention({ count: urgent.length - 1 })}`
          : ''}
      </span>
    </p>
    <button
      type="button"
      class="bg-background border-border hover:border-foreground/30 cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold max-[380px]:ms-8"
      onclick={() => void goto(item.href, { reset: false })}
    >
      {authStore.canWrite ? m.dashboard_update() : m.dashboard_view()}
    </button>
  </div>
{/if}
