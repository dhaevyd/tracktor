<script lang="ts">
  import Banknote from '@lucide/svelte/icons/banknote';
  import Fuel from '@lucide/svelte/icons/fuel';
  import ReceiptText from '@lucide/svelte/icons/receipt-text';
  import Route from '@lucide/svelte/icons/route';

  import {
    calculateFuelOverview,
    FUEL_OVERVIEW_PERIODS,
    type FuelOverviewPeriod,
    type MileageFormat
  } from '$lib/domain/fuel-overview';
  import {
    formatCurrency,
    formatDistance,
    formatFuel,
    getFuelUnit
  } from '$lib/helper/format.helper';
  import { configStore } from '$stores/config.svelte';
  import { fuelLogStore } from '$stores/fuel-log.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import FuelOverviewChart from './FuelOverviewChart.svelte';
  import { addMonths } from 'date-fns';
  import type { Snippet } from 'svelte';
  import { hasHistoryFor } from '$lib/domain/dashboard';
  import * as m from '$lib/paraglide/messages';

  let { side, extra }: { side: Snippet; extra: Snippet } = $props();

  let period = $state<FuelOverviewPeriod>(6);
  const selectedVehicle = $derived(
    vehicleStore.vehicles?.find((vehicle) => vehicle.id === vehicleStore.selectedId)
  );
  const stats = $derived(
    calculateFuelOverview(fuelLogStore.fuelLogs ?? [], {
      months: period,
      mileageFormat: configStore.configs.mileageUnitFormat as MileageFormat,
      distanceUnit: configStore.configs.unitOfDistance,
      volumeUnit: configStore.configs.unitOfVolume
    })
  );
  const earlier = $derived(
    calculateFuelOverview(fuelLogStore.fuelLogs ?? [], {
      months: period,
      now: new Date(stats.start.getTime() - 1),
      mileageFormat: configStore.configs.mileageUnitFormat as MileageFormat
    }).monthlyActivity
  );
  const comparable = $derived(
    !!earlier[0] &&
      hasHistoryFor(
        fuelLogStore.fuelLogs ?? [],
        addMonths(earlier[0].date, 1),
        configStore.configs.timezone
      )
  );
  const loading = $derived(
    !fuelLogStore.error && fuelLogStore.loadedFor !== vehicleStore.selectedId
  );
  const unavailable = $derived(!!fuelLogStore.error || loading);
  const fuelType = $derived(selectedVehicle?.fuelType ?? 'petrol');
</script>

<section class="space-y-4" aria-label={m.dashboard_fuel_activity()}>
  {#if configStore.configs.featureFuelLog}
    <div class="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h3 class="text-foreground text-sm font-semibold tracking-tight">
          {m.dashboard_fuel_activity()}
        </h3>
        <p class="text-muted-foreground text-xs">{m.dashboard_fuel_activity_hint()}</p>
      </div>
      <div
        class="border-border/70 bg-muted/50 inline-flex items-center gap-0.5 rounded-lg border p-0.5"
        role="group"
        aria-label={m.dashboard_period()}
      >
        {#each FUEL_OVERVIEW_PERIODS as months (months)}
          <button
            type="button"
            onclick={() => (period = months)}
            class={`mono cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
              period === months
                ? 'bg-background text-primary ring-border/70 shadow-2xs ring-1'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {months}M
          </button>
        {/each}
      </div>
    </div>

    <div class="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      <article class="border-border/70 bg-card min-w-0 rounded-xl border p-4">
        <div
          class="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase"
        >
          <Banknote class="text-primary/80 size-3.5 shrink-0" />
          <span class="truncate">{m.dashboard_fuel_spend()}</span>
        </div>
        <strong
          class="mono text-foreground mt-2 block truncate text-xl font-bold max-[359px]:text-lg sm:text-2xl"
        >
          {unavailable ? '—' : formatCurrency(stats.fuelSpend)}
        </strong>
      </article>
      <article class="border-border/70 bg-card min-w-0 rounded-xl border p-4">
        <div
          class="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase"
        >
          <Route class="text-primary/80 size-3.5 shrink-0" />
          <span class="truncate">{m.dashboard_distance()}</span>
        </div>
        <strong
          class="mono text-foreground mt-2 block truncate text-xl font-bold max-[359px]:text-lg sm:text-2xl"
        >
          {unavailable || stats.distance === null ? '—' : formatDistance(stats.distance)}
        </strong>
      </article>
      <article class="border-border/70 bg-card min-w-0 rounded-xl border p-4">
        <div
          class="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase"
        >
          <Fuel class="text-primary/80 size-3.5 shrink-0" />
          <span class="truncate">{m.dashboard_fuel_added()}</span>
        </div>
        <strong
          class="mono text-foreground mt-2 block truncate text-xl font-bold max-[359px]:text-lg sm:text-2xl"
        >
          {unavailable ? '—' : formatFuel(stats.fuelAdded, fuelType)}
        </strong>
      </article>
      <article class="border-border/70 bg-card min-w-0 rounded-xl border p-4">
        <div
          class="text-muted-foreground flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase"
        >
          <ReceiptText class="text-primary/80 size-3.5 shrink-0" />
          <span class="truncate">{m.dashboard_avg_price()}</span>
        </div>
        <strong
          class="mono text-foreground mt-2 block truncate text-xl font-bold max-[359px]:text-lg sm:text-2xl"
        >
          {unavailable || stats.averageFuelPrice === null
            ? '—'
            : `${formatCurrency(stats.averageFuelPrice)}/${getFuelUnit(fuelType)}`}
        </strong>
      </article>
    </div>
  {/if}

  <!-- One column on small screens: compliance, chart, activity. -->
  <div class="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
    <div class="min-w-0 lg:col-start-3 lg:row-start-1">{@render side()}</div>
    <div class="min-w-0 lg:col-span-2 lg:col-start-1 lg:row-span-2 lg:row-start-1">
      {#if configStore.configs.featureFuelLog}
        {#if fuelLogStore.error}
          <p class="bg-card text-muted-foreground rounded-xl border p-6 text-center text-sm">
            {m.dashboard_unavailable()}
          </p>
        {:else}
          <FuelOverviewChart
            activity={stats.monthlyActivity}
            previous={comparable ? earlier : []}
            fuelUnit={getFuelUnit(fuelType)}
            {loading}
          />
        {/if}
      {/if}
    </div>
    <div class="min-w-0 lg:col-start-3 lg:row-start-2">{@render extra()}</div>
  </div>
</section>
