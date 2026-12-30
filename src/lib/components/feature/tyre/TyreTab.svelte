<script lang="ts">
  import FeatureTabShell from '$appui/FeatureTabShell.svelte';

  import TyreForm from './TyreForm.svelte';
  import TyreList from './TyreList.svelte';
</script>

<FeatureTabShell
  title="Tyre health"
  listComponent={TyreList}
  addSheetTitle="Add tyre"
  addSheetComponent={TyreForm}
/>
