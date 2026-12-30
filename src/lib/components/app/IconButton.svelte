<script lang="ts">
  import type { Component } from 'svelte';

  const {
    id = '',
    buttonStyles,
    iconStyles,
    onclick,
    icon: Icon,
    ariaLabel
  }: {
    buttonStyles: string;
    iconStyles: string;
    onclick: () => void;
    icon: Component;
    ariaLabel: string;
    id?: string;
  } = $props();
</script>

<button
  id="icon-button-{id || 'default'}"
  type="button"
  class={`icon-button inline-flex h-10 w-10 cursor-pointer items-center justify-center overflow-visible rounded-full leading-none transition-colors duration-300 ${buttonStyles}`}
  {onclick}
  aria-label={ariaLabel}
>
  <Icon class={`block h-6 w-6 overflow-visible transition-colors duration-300 ${iconStyles}`} />
</button>

<style>
  /* Prevent SVG ascenders/descenders from getting clipped by any parent line-box quirks */
  #icon-button-default,
  [id^='icon-button-'] {
    line-height: 0;
    overflow: visible;
  }

  /* Ensure lucide icons don't overflow their own viewBox weirdly */
  [id^='icon-button-'] :global(svg) {
    display: block;
    overflow: visible;
  }
</style>
