<script lang="ts">
  import FeatureTabShell from '$appui/FeatureTabShell.svelte';
  import { configStore } from '$stores/config.svelte';

  import NctForm from './NctForm.svelte';
  import NctList from './NctList.svelte';

  const name = $derived(configStore.configs.inspectionName);
</script>

<FeatureTabShell
  title="{name} history"
  listComponent={NctList}
  addSheetTitle="Add {name} record"
  addSheetComponent={NctForm}
/>
