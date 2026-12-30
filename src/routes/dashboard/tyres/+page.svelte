<script lang="ts">
  import TyreTab from '$feature/tyre/TyreTab.svelte';
  import DashboardFeaturePage from '$layout/DashboardFeaturePage.svelte';
  import { Features } from '$lib/helper/feature.helper';
</script>

<DashboardFeaturePage
  feature={Features.TYRE_HEALTH}
  containerId="tyre-health-page-container"
  disabledTitle="Tyre health is disabled"
  disabledHint="Enable Tyre Health in settings to manage tyre condition and replacement history."
  tabComponent={TyreTab}
/>
