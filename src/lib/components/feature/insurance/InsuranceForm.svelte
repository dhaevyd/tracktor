<script lang="ts">
  import { withBase } from '$lib/utils';
  import * as Form from '$ui/form/index.js';
  import FormLabel from '$appui/FormLabel.svelte';
  import Input from '$appui/input.svelte';
  import { Textarea } from '$ui/textarea';
  import { formatDate, parseDate } from '$lib/helper/format.helper';
  import { saveInsuranceWithAttachment } from '$lib/services/insurance.service';
  import { insuranceStore } from '$stores/insurance.svelte';
  import * as m from '$lib/paraglide/messages';
  import { insuranceSchema } from '$lib/domain/insurance';
  import { FileDropZone, AutocompleteInput } from '$lib/components/app';
  import { getInsuranceProviderSuggestions } from '$lib/services/autocomplete.service';
  import Banknote from '@lucide/svelte/icons/banknote';
  import Calendar1 from '@lucide/svelte/icons/calendar-1';
  import IdCard from '@lucide/svelte/icons/id-card';
  import Building2 from '@lucide/svelte/icons/building-2';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { toast } from 'svelte-sonner';
  import { superForm, defaults } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  let { data } = $props();

  let attachment = $state<File>();
  let removeExistingAttachment = $state(false);
  let processing = $state(false);
  let insuranceProviderSuggestions = $state<string[]>([]);
  let loadingSuggestions = $state(false);

  // For showing existing attachment when editing
  const existingAttachmentUrl = $derived(
    data?.attachment ? withBase(`/api/files/${data.attachment}`) : undefined
  );

  const form = superForm(defaults(zod4(insuranceSchema)), {
    validators: zod4(insuranceSchema),
    SPA: true,
    resetForm: false,
    onUpdated: async ({ form: f }) => {
      if (f.valid) {
        processing = true;
        saveInsuranceWithAttachment(
          {
            ...f.data,
            recurrenceType: 'none',
            recurrenceInterval: 1,
            startDate: parseDate(f.data.startDate),
            endDate: f.data.endDate ? parseDate(f.data.endDate) : null
          },
          attachment,
          removeExistingAttachment
        ).then((res) => {
          if (res.status == 'OK') {
            toast.success(m[data ? 'insurance_toast_updated' : 'insurance_toast_saved']());
            attachment = undefined;
            sheetStore.closeSheet(() => insuranceStore.refreshInsurances());
          } else {
            toast.error(m.insurance_toast_error_prefix() + res.error);
          }
          processing = false;
        });
      } else {
        toast.error(m.insurance_form_error_fix());
        f.errors._errors?.forEach((err) => toast.error(err));
        console.error('Form validation errors:', f.errors);
      }
    }
  });
  const { form: formData, enhance } = form;

  $effect(() => {
    if (data) {
      formData.set({
        ...data,
        recurrenceType: 'none',
        recurrenceInterval: 1,
        startDate: formatDate(data.startDate),
        endDate: data.endDate ? formatDate(data.endDate) : '',
        attachment: null
      });
      // Reset attachment state when editing existing record
      attachment = undefined;
      removeExistingAttachment = false;
    }
    formData.update((fd) => {
      return {
        ...fd,
        recurrenceType: 'none',
        recurrenceInterval: 1,
        vehicleId: vehicleStore.selectedId || ''
      };
    });
  });

  // Load autocomplete suggestions
  $effect(() => {
    loadingSuggestions = true;
    getInsuranceProviderSuggestions().then((suggestions) => {
      insuranceProviderSuggestions = suggestions;
      loadingSuggestions = false;
    });
  });
</script>

<form id="insurance-form" use:enhance onsubmit={(e) => e.preventDefault()}>
  <fieldset class="flex flex-col gap-4" disabled={processing}>
    <Form.Field {form} name="attachment" class="w-full">
      <Form.Control>
        <FormLabel description={m.insurance_form_attachment_desc()}>
          {m.insurance_form_attachment_label()}
        </FormLabel>
        <FileDropZone
          bind:file={attachment}
          existingFileUrl={existingAttachmentUrl}
          bind:removeExisting={removeExistingAttachment}
          variant="attachment"
          accept="application/pdf,image/*"
        />
      </Form.Control>
    </Form.Field>
    <Form.Field {form} name="provider" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_provider_desc()}>
            {m.insurance_form_provider_label()}
          </FormLabel>
          <AutocompleteInput
            {...props}
            bind:value={$formData.provider}
            icon={Building2}
            suggestions={insuranceProviderSuggestions}
            loading={loadingSuggestions}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="policyNumber" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_policy_number_desc()}>
            {m.insurance_form_policy_number_label()}
          </FormLabel>
          <Input {...props} bind:value={$formData.policyNumber} icon={IdCard} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="startDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_start_date_desc()}>
            {m.insurance_form_start_date_label()}
          </FormLabel>
          <Input {...props} bind:value={$formData.startDate} icon={Calendar1} type="calendar" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="endDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_end_date_desc()}>
            {m.insurance_form_end_date_label()}
          </FormLabel>
          <Input {...props} bind:value={$formData.endDate} icon={Calendar1} type="calendar" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="cost" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_cost_desc()}>
            {m.insurance_form_cost_label()}
          </FormLabel>
          <Input {...props} bind:value={$formData.cost} icon={Banknote} type="number" step=".01" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="notes" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <FormLabel description={m.insurance_form_notes_desc()}>
            {m.insurance_form_notes_label()}
          </FormLabel>
          <Textarea
            {...props}
            placeholder={m.insurance_form_notes_placeholder()}
            class="resize-none"
            bind:value={$formData.notes}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>
    <SubmitButton {processing} class="w-full">{m.common_submit()}</SubmitButton>
  </fieldset>
</form>
