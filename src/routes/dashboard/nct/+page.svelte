<script lang="ts">
  import NctTab from '$feature/nct/NctTab.svelte';
  import DashboardFeaturePage from '$layout/DashboardFeaturePage.svelte';
  import { Features } from '$lib/helper/feature.helper';
  import {
    feature_nct_disabled_hint,
    feature_nct_disabled_title
  } from '$lib/paraglide/messages/_index.js';
</script>

<DashboardFeaturePage
  feature={Features.NCT}
  containerId="nct-page-container"
  disabledTitle={feature_nct_disabled_title()}
  disabledHint={feature_nct_disabled_hint()}
  tabComponent={NctTab}
/>
