<script lang="ts">
  import { toast } from 'svelte-sonner';

  import CrudActionsMenu from '$appui/CrudActionsMenu.svelte';
  import type { Tyre } from '$lib/domain/tyre';
  import { deleteTyre } from '$lib/services/tyre.service';
  import { sheetStore } from '$stores/sheet.svelte';

  import TyreForm from './TyreForm.svelte';

  let { tyre, onaction }: { tyre: Tyre; onaction: () => void } = $props();

  function editRecord(): void {
    sheetStore.openSheet(TyreForm, 'Edit tyre', '', {
      tyre,
      onReplace: () =>
        sheetStore.openSheet(
          TyreForm,
          'Replace tyre',
          'Record removal details and the new tyre fitted at this wheel.',
          { tyre, replacement: true }
        )
    });
  }

  async function deleteRecord(closeDialog: () => void): Promise<void> {
    const result = await deleteTyre(tyre);
    if (result.status === 'ERROR') {
      toast.error(result.error ?? 'Failed to delete tyre.');
      return;
    }

    closeDialog();
    toast.success('Tyre deleted successfully.');
    onaction();
  }
</script>

<CrudActionsMenu
  record={tyre}
  menuId="tyre-context-menu-{tyre.id}"
  triggerId="tyre-menu-trigger-{tyre.id}"
  contentId="tyre-menu-content-{tyre.id}"
  editItemId="tyre-menu-edit-{tyre.id}"
  deleteItemId="tyre-menu-delete-{tyre.id}"
  openLabel="Open tyre actions"
  editLabel="Edit"
  deleteLabel="Delete"
  onEdit={editRecord}
  onDelete={deleteRecord}
  extraItems={tyre.status === 'active'
    ? [
        {
          id: `tyre-menu-replace-${tyre.id}`,
          label: 'Replace',
          onclick: () =>
            sheetStore.openSheet(TyreForm, 'Replace tyre', '', { tyre, replacement: true })
        }
      ]
    : []}
/>
