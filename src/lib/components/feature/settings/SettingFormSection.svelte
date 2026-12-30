<script lang="ts">
  import * as Accordion from '$lib/components/ui/accordion';
  import type { Snippet } from 'svelte';

  const {
    title,
    subtitle,
    children
  }: {
    title?: string;
    subtitle?: string;
    separator?: boolean;
    children: Snippet;
  } = $props();
</script>

<Accordion.Item
  value={title}
  class="border-border/60 bg-background/60 mb-3 rounded-xl border px-4 py-1 shadow-2xs last:mb-0"
>
  <Accordion.Trigger
    class="hover:text-primary items-center rounded-lg py-3 hover:cursor-pointer hover:no-underline"
  >
    <div class="text-left">
      {#if title}<h3 class="text-foreground text-sm font-semibold">{title}</h3>{/if}
      {#if subtitle}<p class="text-muted-foreground mt-0.5 text-xs">{subtitle}</p>{/if}
    </div>
  </Accordion.Trigger>
  <Accordion.Content class="flex flex-col gap-4 pt-1 pb-4 text-balance">
    {@render children()}
  </Accordion.Content>
</Accordion.Item>
