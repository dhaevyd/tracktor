<script lang="ts">
  import BrandPanel from '$appui/BrandPanel.svelte';
  import { page } from '$app/state';
  import * as Card from '$lib/components/ui/card/index.js';

  let { children } = $props();

  // Use URL pathname for reliable tracking
  let currentPath = $derived(page.url.pathname);
</script>

<div
  id="auth-container"
  class="brand-pages bg-background relative flex w-full grow items-center justify-center gap-6 overflow-hidden p-4 md:p-10"
>
  <div id="auth-card-wrapper" class="relative z-10 w-full max-w-2xl">
    <Card.Root
      id="auth-card-root"
      class="border-border/70 bg-card/90 overflow-hidden rounded-2xl border p-0 shadow-xl backdrop-blur-md"
    >
      <Card.Content id="auth-card-content" class="grid p-0 md:grid-cols-2">
        <BrandPanel />
        <div id="auth-form-section" class="flex items-center p-6 md:p-8">
          {#key currentPath}
            <div id="auth-form-wrapper" class="w-full">
              {@render children()}
            </div>
          {/key}
        </div>
      </Card.Content>
    </Card.Root>
  </div>
</div>
