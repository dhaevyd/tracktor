<script lang="ts">
  import BrandPanel from '$appui/BrandPanel.svelte';
  import { goto } from '$app/navigation';
  import { authStore } from '$stores/auth.svelte';
  import { onMount } from 'svelte';
  import Skeleton from '$lib/components/ui/skeleton/skeleton.svelte';
  import * as Card from '$lib/components/ui/card/index.js';

  let authCheckComplete = $state(false);

  onMount(async () => {
    await authStore.checkAuthStatus();
    authCheckComplete = true;

    if (authStore.isLoggedIn) goto('/dashboard', { replaceState: true });
    else goto('/login', { replaceState: true });
  });
</script>

{#if !authCheckComplete}
  <div
    id="root-auth-loading-container"
    class="brand-pages bg-background flex w-full grow items-center justify-center gap-6 overflow-hidden p-4 md:p-10"
  >
    <div id="root-loading-card-wrapper" class="w-full max-w-2xl">
      <Card.Root id="root-loading-card" class="overflow-hidden p-0">
        <Card.Content id="root-loading-card-content" class="grid p-0 md:grid-cols-2">
          <BrandPanel />
          <div id="root-loading-form-section" class="flex items-center p-6 md:p-8">
            <div id="root-loading-form-content" class="w-full space-y-6">
              <div id="root-loading-field-1" class="space-y-2">
                <Skeleton class="h-4 w-20" />
                <Skeleton class="h-10 w-full" />
              </div>
              <div id="root-loading-field-2" class="space-y-2">
                <Skeleton class="h-4 w-16" />
                <Skeleton class="h-10 w-full" />
              </div>
              <Skeleton id="root-loading-button" class="h-10 w-full" />
            </div>
          </div>
        </Card.Content>
      </Card.Root>
    </div>
  </div>
{/if}
