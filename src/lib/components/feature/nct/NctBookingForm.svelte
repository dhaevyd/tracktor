<script lang="ts">
  import Calendar1 from '@lucide/svelte/icons/calendar-1';
  import Clock from '@lucide/svelte/icons/clock';
  import MapPin from '@lucide/svelte/icons/map-pin';
  import { toast } from 'svelte-sonner';
  import { defaults, superForm } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';

  import Input from '$appui/input.svelte';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { nctBookingSchema, type Nct } from '$lib/domain/nct';
  import * as m from '$lib/paraglide/messages';
  import { setNctRenewalStatus } from '$lib/services/nct.service';
  import { nctStore } from '$stores/nct.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import * as Form from '$ui/form/index.js';

  let { data }: { data: Nct } = $props();

  let processing = $state(false);

  // The sheet makes a new form for every record it opens.
  // svelte-ignore state_referenced_locally
  const booking = {
    bookedDate: data.bookedDate ?? '',
    bookedTime: data.bookedTime,
    bookedCentre: data.bookedCentre
  };

  const form = superForm(defaults(booking, zod4(nctBookingSchema)), {
    validators: zod4(nctBookingSchema),
    SPA: true,
    // An error appearing as a field is left would move the button from under the click.
    validationMethod: 'submit-only',
    resetForm: false,
    onUpdate: async ({ form: submitted }) => {
      if (!submitted.valid) return;
      processing = true;
      const response = await setNctRenewalStatus(data, 'booked', submitted.data);
      processing = false;
      if (response.status === 'OK') {
        toast.success(m.inspection_booking_saved());
        sheetStore.closeSheet(() => nctStore.refreshNcts());
      } else {
        toast.error(response.error || m.record_status_failed());
      }
    }
  });

  const { form: formData, enhance } = form;
</script>

<form id="nct-booking-form" use:enhance onsubmit={(event) => event.preventDefault()}>
  <fieldset class="flex flex-col gap-4" disabled={processing}>
    <Form.Field {form} name="bookedDate" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m.inspection_booking_date()}</Form.Label>
          <Input {...props} bind:value={$formData.bookedDate} icon={Calendar1} type="date" />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="bookedTime" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m.inspection_booking_time()}</Form.Label>
          <Input
            {...props}
            bind:value={
              () => $formData.bookedTime ?? '', (time) => ($formData.bookedTime = time || null)
            }
            icon={Clock}
            type="time"
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="bookedCentre" class="w-full">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>{m.inspection_booking_centre()}</Form.Label>
          <Input
            {...props}
            bind:value={
              () => $formData.bookedCentre ?? '',
              (centre) => ($formData.bookedCentre = centre || null)
            }
            icon={MapPin}
            maxlength={80}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <SubmitButton {processing} class="w-full">{m.inspection_save_booking()}</SubmitButton>
  </fieldset>
</form>
