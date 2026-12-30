<script lang="ts">
  import { Dialog } from 'bits-ui';
  import { tick } from 'svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import Skeleton from '$lib/components/ui/skeleton/skeleton.svelte';
  import XIcon from '@lucide/svelte/icons/x';

  let FormComponent = $derived(sheetStore.formComponent);
  let formData = $derived(sheetStore.formData);
  let title = $derived(sheetStore.title);
  let description = $derived(sheetStore.description);

  let sheet = $state<HTMLElement | null>(null);
  let opener: HTMLElement | null = null;

  /** The button a menu hangs from, for a sheet opened from that menu: the menu itself is gone by then. */
  function returnTarget(element: Element | null): HTMLElement | null {
    const menu = element?.closest('[role="menu"]');
    if (menu) return returnTarget(document.querySelector(`[aria-controls="${menu.id}"]`));
    return element instanceof HTMLElement ? element : null;
  }

  /** The first field, or on a touch screen the sheet itself, so the on-screen keyboard stays down. */
  function focusForm() {
    const field = matchMedia('(pointer: coarse)').matches
      ? undefined
      : Array.from(
          sheet?.querySelectorAll<HTMLElement>(
            '#app-sheet-content :is(input:not([type="hidden"], [type="file"]), select, textarea, [data-popover-trigger][name], [data-select-trigger]):not(:disabled)'
          ) ?? []
        ).find((element) => element.offsetParent !== null);
    (field ?? sheet)?.focus();
  }

  // One form can lead to another, as Edit tyre does to Replace tyre.
  $effect(() => {
    void formData;
    if (sheet && FormComponent) void tick().then(focusForm);
  });
</script>

<Dialog.Root
  bind:open={() => sheetStore.open, (open) => (open ? undefined : sheetStore.closeSheet())}
>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs" />
    <Dialog.Content
      id="app-sheet"
      bind:ref={sheet}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        opener = returnTarget(document.activeElement);
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        opener?.focus();
      }}
      onInteractOutside={(event) => {
        // Dismissing a message must not throw the form away.
        if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault();
      }}
      class="bg-background/95 border-border/70 fixed inset-x-0 top-6 bottom-0 z-50 flex flex-col rounded-t-2xl border-t shadow-2xl backdrop-blur-xl focus:outline-none sm:inset-y-0 sm:start-auto sm:top-0 sm:h-full sm:w-3/4 sm:max-w-md sm:rounded-none sm:border-s sm:border-t-0"
    >
      <div
        class="bg-muted-foreground/25 mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full sm:hidden"
      ></div>
      <header
        id="app-sheet-header"
        class="border-border/50 shrink-0 border-b px-4 pt-3 pb-3.5 sm:px-6 sm:pt-5"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-0.5">
            <Dialog.Title
              id="app-sheet-title"
              level={2}
              class="text-foreground text-xl font-bold tracking-tight"
            >
              {title}
            </Dialog.Title>
            {#if description}
              <Dialog.Description id="app-sheet-description" class="text-muted-foreground text-xs">
                {description}
              </Dialog.Description>
            {/if}
          </div>
          <Dialog.Close
            class="ring-offset-background focus-visible:ring-ring hover:bg-muted text-muted-foreground hover:text-foreground rounded-lg p-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            aria-label="Close"
          >
            <XIcon class="size-4" />
          </Dialog.Close>
        </div>
      </header>

      <div
        id="app-sheet-content"
        class="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-6 sm:px-6"
      >
        {#if FormComponent}
          <svelte:boundary onerror={(error) => console.error('AppSheet form error', error)}>
            <FormComponent data={formData} />
            {#snippet failed(error)}
              <div id="app-sheet-error" class="text-destructive mt-4 rounded-md border p-4 text-sm">
                Unable to open this form: {error instanceof Error ? error.message : String(error)}
              </div>
            {/snippet}
          </svelte:boundary>
        {:else}
          <div class="space-y-6 pt-4">
            <div class="space-y-2">
              <Skeleton class="h-4 w-20" />
              <Skeleton class="h-10 w-full" />
            </div>
            <div class="space-y-2">
              <Skeleton class="h-4 w-24" />
              <Skeleton class="h-10 w-full" />
            </div>
            <div class="space-y-2">
              <Skeleton class="h-4 w-16" />
              <Skeleton class="h-10 w-full" />
            </div>
            <div class="space-y-2">
              <Skeleton class="h-4 w-28" />
              <Skeleton class="h-24 w-full" />
            </div>
            <Skeleton class="h-10 w-full" />
          </div>
        {/if}
      </div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
