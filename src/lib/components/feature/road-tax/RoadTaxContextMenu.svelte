<script lang="ts">
  import * as m from '$lib/paraglide/messages';
  import { toast } from 'svelte-sonner';

  import CrudActionsMenu from '$appui/CrudActionsMenu.svelte';
  import type { RoadTax } from '$lib/domain/road-tax';
  import { deleteRoadTax, setRoadTaxCompleted } from '$lib/services/road-tax.service';
  import { sheetStore } from '$stores/sheet.svelte';

  import RoadTaxForm from './RoadTaxForm.svelte';

  let { roadTax, onaction }: { roadTax: RoadTax; onaction: () => void } = $props();

  const toggleCompleted = async () => {
    const result = await setRoadTaxCompleted(roadTax, !roadTax.isCompleted);
    if (result.status === 'OK') {
      toast.success(m.record_status_updated());
      onaction();
    } else {
      toast.error(result.error || m.record_status_failed());
    }
  };

  const deleteRecord = async (closeDialog: () => void) => {
    const result = await deleteRoadTax(roadTax);

    if (result.status === 'OK') {
      closeDialog();
      toast.success('Road tax record deleted.');
      onaction();
    } else {
      toast.error(result.error || 'Failed to delete road tax record.');
    }
  };
</script>

<CrudActionsMenu
  record={roadTax}
  menuId="road-tax-context-menu"
  triggerId="road-tax-menu-trigger"
  contentId="road-tax-menu-content"
  editItemId="road-tax-menu-edit"
  deleteItemId="road-tax-menu-delete"
  openLabel="Open road tax actions"
  editLabel="Edit road tax record"
  deleteLabel="Delete road tax record"
  onEdit={() => sheetStore.openSheet(RoadTaxForm, 'Edit road tax record', '', roadTax)}
  onDelete={deleteRecord}
  extraItems={[
    {
      id: 'road-tax-menu-toggle-completed',
      label: roadTax.isCompleted ? m.record_mark_active() : m.record_mark_completed(),
      onclick: toggleCompleted
    }
  ]}
/>
