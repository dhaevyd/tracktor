<script lang="ts">
  import { configStore } from '$stores/config.svelte';
  import CrudActionsMenu from '$appui/CrudActionsMenu.svelte';
  import * as m from '$lib/paraglide/messages';
  import type { Nct, NctRenewalStatus } from '$lib/domain/nct';
  import { deleteNct, setNctRenewalStatus } from '$lib/services/nct.service';
  import { sheetStore } from '$stores/sheet.svelte';
  import { toast } from 'svelte-sonner';

  import { openBooking, openResult } from './nct-sheets';
  import NctForm from './NctForm.svelte';

  interface Props {
    nct: Nct;
    /** Replaced by a later test, so there is nothing left to book for it. */
    past?: boolean;
    onaction: () => void;
  }

  let { nct, past = false, onaction }: Props = $props();

  const name = $derived(configStore.configs.inspectionName);

  const setStatus = async (renewalStatus: NctRenewalStatus) => {
    const response = await setNctRenewalStatus(nct, renewalStatus);
    if (response.status === 'OK') {
      toast.success(m.record_status_updated());
      onaction();
    } else {
      toast.error(response.error || m.record_status_failed());
    }
  };

  const item = (id: string, label: string, onclick: () => void) => ({
    id: `nct-menu-${id}-${nct.id}`,
    label,
    onclick
  });

  const statusItems = $derived.by(() => {
    const status = nct.renewalStatus;
    if (status === 'completed') {
      return [item('active', m.record_mark_active(), () => setStatus('active'))];
    }
    const completed = item('completed', m.record_mark_completed(), () => setStatus('completed'));
    if (past) return [completed];
    if (status === 'booked') {
      return [
        item('result', m.inspection_record_result(), () => openResult(nct)),
        item('book', m.inspection_change_booking(), () => openBooking(nct)),
        item('active', m.inspection_cancel_booking(), () => setStatus('active')),
        completed
      ];
    }
    return [
      item('book', m.inspection_book(), () => openBooking(nct)),
      status === 'pending'
        ? item('active', m.inspection_clear_pending(), () => setStatus('active'))
        : item('pending', m.record_mark_pending(), () => setStatus('pending')),
      completed
    ];
  });

  const deleteRecord = async (closeDialog: () => void) => {
    const response = await deleteNct(nct);
    if (response.status === 'OK') {
      closeDialog();
      toast.success(`${name} record deleted.`);
      onaction();
    } else {
      toast.error(response.error || `Failed to delete ${name} record.`);
    }
  };
</script>

<CrudActionsMenu
  record={nct}
  menuId="nct-context-menu-{nct.id}"
  triggerId="nct-menu-trigger-{nct.id}"
  contentId="nct-menu-content-{nct.id}"
  editItemId="nct-menu-edit-{nct.id}"
  deleteItemId="nct-menu-delete-{nct.id}"
  openLabel="Open {name} actions"
  editLabel="Edit"
  deleteLabel="Delete"
  onEdit={() => sheetStore.openSheet(NctForm, `Edit ${name} record`, '', nct)}
  onDelete={deleteRecord}
  extraItems={statusItems}
/>
