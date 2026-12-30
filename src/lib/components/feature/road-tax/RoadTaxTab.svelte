<script lang="ts">
  import FeatureTabShell from '$appui/FeatureTabShell.svelte';
  import { nav_road_tax } from '$lib/paraglide/messages/_index.js';

  import RoadTaxForm from './RoadTaxForm.svelte';
  import RoadTaxList from './RoadTaxList.svelte';
</script>

<FeatureTabShell
  title={nav_road_tax()}
  listComponent={RoadTaxList}
  addSheetTitle="Add road tax record"
  addSheetComponent={RoadTaxForm}
/>
