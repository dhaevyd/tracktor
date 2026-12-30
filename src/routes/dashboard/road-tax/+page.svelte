<script lang="ts">
  import RoadTaxTab from '$feature/road-tax/RoadTaxTab.svelte';
  import DashboardFeaturePage from '$layout/DashboardFeaturePage.svelte';
  import { Features } from '$lib/helper/feature.helper';
  import {
    feature_road_tax_disabled_hint,
    feature_road_tax_disabled_title
  } from '$lib/paraglide/messages/_index.js';
</script>

<DashboardFeaturePage
  feature={Features.ROAD_TAX}
  containerId="road-tax-page-container"
  disabledTitle={feature_road_tax_disabled_title()}
  disabledHint={feature_road_tax_disabled_hint()}
  tabComponent={RoadTaxTab}
/>
