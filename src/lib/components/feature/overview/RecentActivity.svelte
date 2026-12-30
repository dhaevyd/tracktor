<script lang="ts">
  import Fuel from '@lucide/svelte/icons/fuel';
  import Wrench from '@lucide/svelte/icons/wrench';
  import { recentActivity } from '$lib/domain/dashboard';
  import { formatCalendarDay, formatCurrency, formatFuel } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import { configStore } from '$stores/config.svelte';
  import { fuelLogStore } from '$stores/fuel-log.svelte';
  import { maintenanceStore } from '$stores/maintenance.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  const sources = $derived(
    [
      configStore.configs.featureFuelLog && fuelLogStore,
      configStore.configs.featureMaintenance && maintenanceStore
    ].filter((source) => !!source)
  );
  const failed = $derived(sources.some((source) => source.error));
  const loading = $derived(sources.some((source) => source.loadedFor !== vehicleStore.selectedId));
  const fuelType = $derived(
    vehicleStore.vehicles?.find((vehicle) => vehicle.id === vehicleStore.selectedId)?.fuelType ??
      'petrol'
  );
  const items = $derived(
    recentActivity(
      configStore.configs.featureFuelLog ? (fuelLogStore.fuelLogs ?? []) : [],
      configStore.configs.featureMaintenance ? (maintenanceStore.maintenanceLogs ?? []) : [],
      5,
      configStore.configs.timezone
    )
  );
</script>

{#if sources.length}
  <section class="bg-card rounded-xl border p-4">
    <h3 class="text-sm font-semibold">{m.dashboard_recent_activity()}</h3>
    {#if failed || loading || items.length === 0}
      <p class="text-muted-foreground py-6 text-center text-sm">
        {failed
          ? m.dashboard_unavailable()
          : loading
            ? m.dashboard_loading()
            : m.dashboard_no_activity()}
      </p>
    {:else}
      <ul class="divide-border/60 mt-2 divide-y">
        {#each items as item, index (index)}
          {@const Icon = item.kind === 'fuel' ? Fuel : Wrench}
          {@const extra =
            item.kind === 'maintenance'
              ? item.serviceCenter
              : item.fuelAmount
                ? formatFuel(item.fuelAmount, fuelType)
                : ''}
          <li class="flex items-center gap-3 py-2.5">
            <span
              class="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg"
            >
              <Icon class="size-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="text-foreground block truncate text-sm font-medium">
                {item.kind === 'fuel' ? m.dashboard_fuel_fill() : m.dashboard_maintenance()}
              </span>
              <span class="text-muted-foreground block truncate text-xs">
                {formatCalendarDay(item.date)}{extra ? ` · ${extra}` : ''}
              </span>
            </span>
            <span class="text-sm font-semibold tabular-nums">{formatCurrency(item.cost)}</span>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}
