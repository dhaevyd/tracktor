<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { cn } from '$lib/utils';

  interface Props {
    id: string;
    title: string;
    titleIcon: Component<{ class?: string }>;
    titleClass?: string;
    class?: string;
    headerExtras?: Snippet;
    actions?: Snippet;
    children?: Snippet;
  }

  let {
    id,
    title,
    titleIcon: TitleIcon,
    titleClass = '',
    class: className = '',
    headerExtras,
    actions,
    children
  }: Props = $props();
</script>

<div
  {id}
  class={cn(
    'border-border/70 bg-card/90 hover:border-primary/40 mt-3 rounded-2xl border p-4 shadow-2xs backdrop-blur-xs transition-all duration-150 hover:shadow-sm lg:p-5',
    className
  )}
>
  <div class="border-border/50 border-b pb-3">
    <div class="flex items-start justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2.5">
        <span
          class={cn(
            'bg-muted/80 ring-border/50 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
            titleClass || 'text-primary'
          )}
        >
          <TitleIcon class="h-4 w-4" />
        </span>
        <h3
          class="text-foreground min-w-0 truncate text-[15px] leading-snug font-semibold tracking-[-0.015em] lg:text-base"
          {title}
        >
          {title}
        </h3>
      </div>
      {#if actions}
        <div class="shrink-0">
          {@render actions()}
        </div>
      {/if}
    </div>
    {#if headerExtras}
      <div class="mt-2.5 flex flex-wrap items-center gap-1.5 pl-10.5">
        {@render headerExtras()}
      </div>
    {/if}
  </div>

  <div class="mt-3.5 grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
    {@render children?.()}
  </div>
</div>
