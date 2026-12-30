<script lang="ts">
  import CirclePlus from '@lucide/svelte/icons/circle-plus';
  import Import from '@lucide/svelte/icons/import';
  import Button from '$ui/button/button.svelte';
  import LabelWithIcon from './LabelWithIcon.svelte';
  import * as m from '$lib/paraglide/messages';

  const {
    title,
    addAction = null,
    addActionDisabled = false,
    importAction = null,
    importActionDisabled = false,
    children
  } = $props();
</script>

<div
  id="tab-container"
  class="tab-container rounded-xl sm:p-1 lg:p-2"
  role="tabpanel"
  aria-labelledby="dashboard-tab"
>
  <div
    id="tab-container-header"
    class="border-border/50 mb-5 flex flex-row items-center justify-between gap-3 border-b pb-3.5"
  >
    <h2
      id="tab-container-title"
      class="text-foreground min-w-0 text-lg leading-tight font-semibold tracking-[-0.02em] max-sm:text-base lg:text-xl"
    >
      {title}
    </h2>
    <div class="flex flex-row items-center gap-2">
      {#if importAction}
        <Button
          id="tab-container-import-btn"
          variant="outline"
          size="icon-sm"
          class="cursor-pointer rounded-lg shadow-2xs"
          onclick={importAction}
          disabled={importActionDisabled}
          aria-label={m.common_import()}
        >
          <Import class="h-4 w-4" />
        </Button>
      {/if}
      {#if addAction}
        <Button
          id="tab-container-add-btn"
          variant="default"
          size="sm"
          disabled={addActionDisabled}
          class="cursor-pointer rounded-lg px-3 shadow-xs transition-all hover:shadow-sm"
          onclick={addAction}
        >
          <LabelWithIcon icon={CirclePlus} label={m.common_add_new()} />
        </Button>
      {/if}
    </div>
  </div>
  {@render children()}
</div>
