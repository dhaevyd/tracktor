<script lang="ts">
  import { untrack } from 'svelte';
  import FuelOverviewDashboard from './FuelOverviewDashboard.svelte';
  import AttentionBanner from './AttentionBanner.svelte';
  import ComplianceList from './ComplianceList.svelte';
  import RecentActivity from './RecentActivity.svelte';
  import { buildComplianceRows } from './compliance-rows';
  import { fuelLogStore } from '$stores/fuel-log.svelte';
  import { maintenanceStore } from '$stores/maintenance.svelte';
  import { insuranceStore } from '$stores/insurance.svelte';
  import { roadTaxStore } from '$stores/road-tax.svelte';
  import { isTabOn } from '$lib/helper/feature.helper';
  import { puccStore } from '$stores/pucc.svelte';
  import { nctStore } from '$stores/nct.svelte';
  import { tyreStore } from '$stores/tyre.svelte';
  import { reminderStore } from '$stores/reminder.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { configStore } from '$stores/config.svelte';
  import * as m from '$lib/paraglide/messages';

  $effect(() => {
    if (!vehicleStore.selectedId) return;
    const cfg = configStore.configs;
    const features = [
      [cfg.featureFuelLog, fuelLogStore.refreshFuelLogs],
      [cfg.featureMaintenance, maintenanceStore.refreshMaintenanceLogs],
      [isTabOn('featureInsurance'), insuranceStore.refreshInsurances],
      [isTabOn('featureRoadTax'), roadTaxStore.refreshRoadTaxes],
      [isTabOn('featureNct'), nctStore.refreshNcts],
      [isTabOn('featurePucc'), puccStore.refreshPuccs],
      [cfg.featureTyreHealth, tyreStore.refreshTyres],
      [cfg.featureReminders, reminderStore.refreshReminders]
    ] as const;
    untrack(() => features.forEach(([enabled, refresh]) => enabled && void refresh()));
  });

  const rows = $derived(buildComplianceRows(new Date()));
</script>

<h2 class="sr-only">{m.nav_overview()}</h2>
<div id="overview-charts-container" class="space-y-4">
  <AttentionBanner {rows} />
  <FuelOverviewDashboard>
    {#snippet side()}
      <ComplianceList {rows} />
    {/snippet}
    {#snippet extra()}
      <RecentActivity />
    {/snippet}
  </FuelOverviewDashboard>
</div>
