<script lang="ts">
  import * as Dialog from '$ui/dialog';
  import Button from '$ui/button/button.svelte';
  import * as m from '$lib/paraglide/messages';

  let { onConfirm, open = $bindable() } = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    id="delete-confirmation-dialog"
    role="alertdialog"
    showCloseButton={false}
    interactOutsideBehavior="ignore"
    class="sm:max-w-sm"
  >
    <Dialog.Header>
      <Dialog.Title id="delete-confirmation-title">{m.delete_dialog_title()}</Dialog.Title>
      <Dialog.Description id="delete-confirmation-message">
        {m.delete_dialog_message()}
      </Dialog.Description>
    </Dialog.Header>
    <Dialog.Footer id="delete-confirmation-actions">
      <Button
        id="delete-confirmation-cancel"
        variant="outline"
        type="button"
        onclick={() => (open = false)}
      >
        {m.common_cancel()}
      </Button>
      <Button
        id="delete-confirmation-confirm"
        variant="destructive"
        type="button"
        onclick={onConfirm}
      >
        {m.delete_dialog_title()}
      </Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
