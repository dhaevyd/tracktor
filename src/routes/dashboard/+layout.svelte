<script lang="ts">
  import AppSheet from '$layout/AppSheet.svelte';
  import DashboardNav from '$layout/DashboardNav.svelte';
  import LabelWithIcon from '$appui/LabelWithIcon.svelte';
  import VehicleForm from '$feature/vehicle/VehicleForm.svelte';
  import VehicleBar from '$feature/vehicle/VehicleBar.svelte';
  import Skeleton from '$lib/components/ui/skeleton/skeleton.svelte';
  import type { OptionalFeature } from '$lib/domain/features';
  import { isTabOn } from '$lib/helper/feature.helper';
  import { configStore } from '$lib/stores/config.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { authStore } from '$stores/auth.svelte';
  import Button from '$ui/button/button.svelte';
  import CirclePlus from '@lucide/svelte/icons/circle-plus';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import {
    app_title,
    app_add_vehicle,
    app_empty_select_message,
    app_empty_select_hint
  } from '$lib/paraglide/messages/_index.js';

  let { children } = $props();

  let isLoading = $state(true);

  onMount(async () => {
    await authStore.checkAuthStatus();
    if (!authStore.isLoggedIn) {
      goto('/login', { replaceState: true });
      return;
    }
    if (authStore.needsWelcome) {
      goto('/welcome', { replaceState: true });
      return;
    }

    configStore.refreshConfigs();

    vehicleStore.refreshVehicles();
    isLoading = false;
  });

  const optionalPages: [OptionalFeature, string][] = [
    ['featureInsurance', '/dashboard/insurance'],
    ['featureRoadTax', '/dashboard/road-tax'],
    ['featureNct', '/dashboard/nct'],
    ['featurePucc', '/dashboard/pollution']
  ];

  // Leave a tab that is switched off, or that the vehicle just chosen does not have.
  $effect(() => {
    const open = optionalPages.find(([, path]) => page.url.pathname.includes(path));
    if (open && !isTabOn(open[0])) goto('/dashboard/overview', { replaceState: true });
  });
</script>

<main id="dashboard-layout-main">
  {#if vehicleStore.processing || isLoading}
    <div id="dashboard-loading-container" class="mx-auto p-4 lg:container lg:p-6">
      <div id="dashboard-loading-header" class="mb-2 flex items-center justify-between gap-4">
        <Skeleton class="h-8 w-48" />
        <Skeleton class="h-8 w-32" />
      </div>

      <div id="dashboard-loading-cards" class="my-4 flex gap-4 overflow-hidden">
        <Skeleton class="h-72 w-80 shrink-0 rounded-2xl" />
        <Skeleton class="h-72 w-80 shrink-0 rounded-2xl" />
        <Skeleton class="h-72 w-80 shrink-0 rounded-2xl" />
      </div>

      <div id="dashboard-loading-content" class="mt-8">
        <div id="dashboard-loading-tabs" class="mb-4 flex gap-2">
          <Skeleton class="h-10 w-24" />
          <Skeleton class="h-10 w-24" />
          <Skeleton class="h-10 w-24" />
        </div>
        <Skeleton class="h-64 w-full rounded-xl" />
      </div>
    </div>
  {:else}
    <div
      id="dashboard-content-container"
      class={[
        'mx-auto p-4 pb-8 lg:container lg:px-6 lg:py-7 lg:pb-10',
        // Room to scroll clear of the floating Log button.
        page.url.pathname.includes('/dashboard/overview') && 'max-sm:pb-24'
      ]}
    >
      <h1 id="dashboard-title" class="sr-only">{app_title()}</h1>
      <VehicleBar />

      <div id="dashboard-details-section" class="mt-4">
        {#if vehicleStore.selectedId}
          <div id="dashboard-vehicle-content" class="space-y-4">
            <DashboardNav />
            <div
              id="dashboard-vehicle-details"
              class={page.url.pathname.includes('/dashboard/overview')
                ? ''
                : 'sm:cockpit-panel border-border/60 rounded-2xl sm:border sm:p-2.5 sm:shadow-sm lg:p-5'}
            >
              {@render children()}
            </div>
          </div>
        {:else}
          <div class="mb-3 flex justify-end">
            {#if authStore.canWrite}
              <Button
                id="dashboard-add-vehicle-btn"
                class="cursor-pointer rounded-xl"
                onclick={() => sheetStore.openSheet(VehicleForm, app_add_vehicle())}
              >
                <LabelWithIcon icon={CirclePlus} label={app_add_vehicle()} />
              </Button>
            {/if}
          </div>
          <div
            id="dashboard-empty-state"
            class="cockpit-panel text-muted-foreground border-border/70 flex h-44 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed text-center shadow-xs"
          >
            <p id="dashboard-empty-message" class="text-foreground text-lg font-semibold">
              {app_empty_select_message()}
            </p>
            <p id="dashboard-empty-hint" class="text-sm">
              {app_empty_select_hint()}
            </p>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</main>

<AppSheet />
