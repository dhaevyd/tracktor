<script lang="ts">
  import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
  import * as Form from '$ui/form/index.js';
  import { Input } from '$ui/input';
  import SettingsFeatureToggle from './SettingsFeatureToggle.svelte';

  interface Props {
    form: any;
    formData: any;
    processing: boolean;
    messages: typeof import('$lib/paraglide/messages');
  }

  let { form, formData, processing, messages: m }: Props = $props();
</script>

<fieldset class="grid gap-4 lg:grid-cols-3" disabled={processing}>
  <div class="space-y-4 lg:col-span-3">
    <div class="divide-border divide-y">
      <SettingsFeatureToggle
        {form}
        name="featurePucc"
        label={m.feature_label_pollution()}
        description={m.feature_desc_pollution()}
        bind:checked={$formData.featurePucc}
        disabled={processing}
      />
      <SettingsFeatureToggle
        {form}
        name="featureRoadTax"
        label={m.feature_label_road_tax()}
        description={m.feature_desc_road_tax()}
        bind:checked={$formData.featureRoadTax}
        disabled={processing}
      />
      <SettingsFeatureToggle
        {form}
        name="featureNct"
        label={$formData.inspectionName || DEFAULT_INSPECTION_NAME}
        description={m.feature_desc_nct()}
        bind:checked={$formData.featureNct}
        disabled={processing}
      />
      <SettingsFeatureToggle
        {form}
        name="featureInsurance"
        label={m.feature_label_insurance()}
        description={m.feature_desc_insurance()}
        bind:checked={$formData.featureInsurance}
        disabled={processing}
      />
    </div>
    {#if $formData.featureNct}
      <Form.Field {form} name="inspectionName" class="max-w-sm">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{m.inspection_name_label()}</Form.Label>
            <Input
              {...props}
              maxlength={20}
              placeholder={DEFAULT_INSPECTION_NAME}
              bind:value={$formData.inspectionName}
            />
          {/snippet}
        </Form.Control>
        <Form.Description class="text-xs">{m.inspection_name_hint()}</Form.Description>
        <Form.FieldErrors />
      </Form.Field>
    {/if}
  </div>
</fieldset>
