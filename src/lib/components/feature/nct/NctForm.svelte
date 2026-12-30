<script lang="ts">
  import { configStore } from '$stores/config.svelte';
  import { withBase } from '$lib/utils';
  import * as Form from '$ui/form/index.js';
  import * as Select from '$ui/select/index.js';
  import { Label } from '$lib/components/ui/label/index.js';
  import Input from '$appui/input.svelte';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { Textarea } from '$ui/textarea';
  import { FileDropZone } from '$lib/components/app';
  import { nctSchema, NCT_RESULTS, type Nct } from '$lib/domain/nct';
  import { saveNctWithAttachment } from '$lib/services/nct.service';
  import { nctStore } from '$stores/nct.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import Banknote from '@lucide/svelte/icons/banknote';
  import Calendar1 from '@lucide/svelte/icons/calendar-1';
  import Gauge from '@lucide/svelte/icons/gauge';
  import Hash from '@lucide/svelte/icons/hash';
  import MapPin from '@lucide/svelte/icons/map-pin';
  import { toast } from 'svelte-sonner';
  import { superForm, defaults } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';

  let { data }: { data?: Nct } = $props();

  const name = $derived(configStore.configs.inspectionName);

  let attachment = $state<File>();
  let removeExistingAttachment = $state(false);
  let processing = $state(false);

  const existingAttachmentUrl = $derived(
    data?.attachmentPath ? withBase(`/api/files/${data.attachmentPath}`) : undefined
  );

  const resultLabels: Record<keyof typeof NCT_RESULTS, string> = {
    pass: 'Pass',
    fail: 'Fail',
    conditional: 'Conditional pass',
    not_recorded: 'Not recorded'
  };

  const form = superForm(defaults(zod4(nctSchema)), {
    validators: zod4(nctSchema),
    SPA: true,
    resetForm: false,
    onUpdated: async ({ form: updatedForm }) => {
      if (!updatedForm.valid) {
        toast.error(`Please fix the highlighted ${name} fields.`);
        updatedForm.errors._errors?.forEach((error) => toast.error(error));
        return;
      }

      processing = true;
      const response = await saveNctWithAttachment(
        updatedForm.data,
        attachment,
        removeExistingAttachment
      );

      if (response.status === 'OK') {
        toast.success(data?.id ? `${name} record updated.` : `${name} record saved.`);
        attachment = undefined;
        sheetStore.closeSheet(() => nctStore.refreshNcts());
      } else {
        toast.error(response.error || `Failed to save ${name} record.`);
      }
      processing = false;
    }
  });

  const { form: formData, enhance } = form;

  const failed = $derived($formData.result === 'fail');

  $effect(() => {
    if (failed && $formData.expiryDate !== $formData.testDate) {
      $formData.expiryDate = $formData.testDate;
    }
  });

  $effect(() => {
    if (data) {
      formData.set({ ...data });
      attachment = undefined;
      removeExistingAttachment = false;
    }

    formData.update((fields) => ({
      ...fields,
      id: data?.id ?? null,
      vehicleId: vehicleStore.selectedId || ''
    }));
  });
</script>

<form id="nct-form" use:enhance onsubmit={(event) => event.preventDefault()}>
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

    <Form.Field {form} name="testDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Test date</Label>
          <Input {...props} bind:value={$formData.testDate} icon={Calendar1} type="date" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="result" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Result</Label>
          <Select.Root bind:value={$formData.result} type="single">
            <Select.Trigger {...props} class="w-full">
              <span>{resultLabels[$formData.result] || 'Select a result'}</span>
            </Select.Trigger>
            <Select.Content>
              {#each Object.keys(NCT_RESULTS) as value}
                <Select.Item {value}>{resultLabels[value as keyof typeof NCT_RESULTS]}</Select.Item>
              {/each}
            </Select.Content>
          </Select.Root>
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <!-- A fail certifies nothing, so there is no expiry date to ask for. -->
    {#if !failed}
      <Form.Field {form} name="expiryDate" class="w-full">
        <Form.Control>
          {#snippet children({ props })}
            <Label>Expiry date</Label>
            <Input {...props} bind:value={$formData.expiryDate} icon={Calendar1} type="date" />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
    {/if}

    <Form.Field {form} name="testCentre" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Test centre</Label>
          <Input {...props} bind:value={$formData.testCentre} icon={MapPin} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="certificateNumber" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Certificate number</Label>
          <Input {...props} bind:value={$formData.certificateNumber} icon={Hash} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="odometer" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Odometer</Label>
          <Input
            {...props}
            bind:value={$formData.odometer}
            icon={Gauge}
            type="number"
            min="0"
            step="1"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="cost" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Label>Cost</Label>
          <Input
            {...props}
            bind:value={$formData.cost}
            icon={Banknote}
            type="number"
            min="0"
            step="0.01"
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
            placeholder="Add {name} notes"
            class="resize-none"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <SubmitButton {processing} class="w-full">Save {name} record</SubmitButton>
  </fieldset>
</form>
