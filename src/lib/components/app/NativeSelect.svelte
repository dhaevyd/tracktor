<script lang="ts">
  import type { HTMLSelectAttributes } from 'svelte/elements';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import { cn } from '$lib/utils.js';

  type Props = Omit<HTMLSelectAttributes, 'class' | 'value'> & {
    options: readonly { value: string; label: string }[];
    value: string;
    class?: string;
  };

  let { options, value = $bindable(), class: className, ...rest }: Props = $props();
</script>

<!-- The system's own picker, sized and shaped like the text inputs next to it. -->
<span class="relative block min-w-0">
  <select
    bind:value
    class={cn(
      'border-input bg-background dark:bg-input/30 hover:border-foreground/30 h-9 w-full min-w-0 cursor-pointer appearance-none truncate rounded-md border ps-3 pe-9 text-base shadow-xs transition-[color,box-shadow] outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
      'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
      className
    )}
    {...rest}
  >
    {#each options as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
  <ChevronDown
    aria-hidden="true"
    class="text-muted-foreground pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2"
  />
</span>
