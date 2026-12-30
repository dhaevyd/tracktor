<script lang="ts">
  import Calendar1 from '@lucide/svelte/icons/calendar-1';
  import CreditCard from '@lucide/svelte/icons/credit-card';
  import Hash from '@lucide/svelte/icons/hash';
  import Banknote from '@lucide/svelte/icons/banknote';
  import { toast } from 'svelte-sonner';
  import { defaults, superForm } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';

  import { FileDropZone } from '$lib/components/app';
  import type { RoadTax } from '$lib/domain/road-tax';
  import { roadTaxSchema } from '$lib/domain/road-tax';
  import { saveRoadTaxWithAttachment } from '$lib/services/road-tax.service';
  import { withBase } from '$lib/utils';
  import { Label } from '$lib/components/ui/label/index.js';
  import Input from '$appui/input.svelte';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { Textarea } from '$ui/textarea';
  import * as Form from '$ui/form/index.js';
  import { roadTaxStore } from '$stores/road-tax.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  let { data }: { data?: RoadTax } = $props();

  let attachment = $state<File>();
  let removeExistingAttachment = $state(false);
  let processing = $state(false);

  const existingAttachmentUrl = $derived(
    data?.attachmentPath ? withBase(`/api/files/${data.attachmentPath}`) : undefined
  );

  const form = superForm(defaults(zod4(roadTaxSchema)), {
    validators: zod4(roadTaxSchema),
    SPA: true,
    resetForm: false,
    onUpdated: async ({ form: updatedForm }) => {
      if (!updatedForm.valid) {
        toast.error('Please fix the road tax form errors.');
        updatedForm.errors._errors?.forEach((error) => toast.error(error));
        return;
      }

      processing = true;
      try {
        const result = await saveRoadTaxWithAttachment(
          updatedForm.data,
          attachment,
          removeExistingAttachment
        );

        if (result.status === 'OK') {
          toast.success(data ? 'Road tax record updated.' : 'Road tax record saved.');
          attachment = undefined;
          sheetStore.closeSheet(() => roadTaxStore.refreshRoadTaxes());
        } else {
          toast.error(result.error || 'Failed to save road tax record.');
        }
      } finally {
        processing = false;
      }
    }
  });
  const { form: formData, enhance } = form;

  $effect(() => {
    if (data) {
      formData.set({
        ...data,
        attachmentPath: null
      });
      attachment = undefined;
      removeExistingAttachment = false;
    }

    formData.update((current) => ({
      ...current,
      vehicleId: vehicleStore.selectedId || ''
    }));
  });
</script>

<form id="road-tax-form" use:enhance onsubmit={(event) => event.preventDefault()}>
  <fieldset class="flex flex-col gap-4" disabled={processing}>
    <Form.Field {form} name="attachmentPath" class="w-full">
      <Form.Control>
        <Label>Attachment</Label>
        <FileDropZone
          bind:file={attachment}
          existingFileUrl={existingAttachmentUrl}
          bind:removeExisting={removeExistingAttachment}
          variant="attachment"
          accept="application/pdf,image/*"
        />
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="renewalDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Renewal date</Label>
          <Input {...props} bind:value={$formData.renewalDate} icon={Calendar1} type="date" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="expiryDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Expiry date</Label>
          <Input {...props} bind:value={$formData.expiryDate} icon={Calendar1} type="date" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="amountPaid" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Amount paid</Label>
          <Input
            {...props}
            bind:value={$formData.amountPaid}
            icon={Banknote}
            type="number"
            min="0"
            step="0.01"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="referenceNumber" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Reference number</Label>
          <Input {...props} bind:value={$formData.referenceNumber} icon={Hash} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="paymentMethod" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Payment method</Label>
          <Input
            {...props}
            bind:value={$formData.paymentMethod}
            icon={CreditCard}
            placeholder="Card, bank transfer, cash…"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="notes" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Notes</Label>
          <Textarea
            {...props}
            bind:value={$formData.notes}
            placeholder="Add any useful details"
            class="resize-none"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <SubmitButton {processing} class="w-full">Save road tax record</SubmitButton>
  </fieldset>
</form>
