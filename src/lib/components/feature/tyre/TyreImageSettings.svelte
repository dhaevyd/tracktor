<script lang="ts">
  import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Save from '@lucide/svelte/icons/save';
  import { toast } from 'svelte-sonner';

  import FileDropZone from '$appui/FileDropZone.svelte';
  import type { Vehicle } from '$lib/domain/vehicle';
  import { TYRE_HEALTH_CAR_IMAGE, resolveTyreHealthCarImage } from '$lib/domain/tyre-board';
  import {
    resetVehicleTyreHealthImage,
    uploadVehicleTyreHealthImage
  } from '$lib/services/vehicle-tyre-image.service';
  import { sheetStore } from '$stores/sheet.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import Button from '$ui/button/button.svelte';
  import { withBase } from '$lib/utils';

  let { data }: { data: { vehicle: Vehicle } } = $props();

  let file = $state<File>();
  let processing = $state(false);
  let errorMessage = $state('');

  const currentImageUrl = $derived(
    withBase(resolveTyreHealthCarImage(data.vehicle.tyreHealthImage))
  );
  const isCustom = $derived(Boolean(data.vehicle.tyreHealthImage));

  async function saveImage() {
    if (!data.vehicle.id || !file || processing) return;
    processing = true;
    errorMessage = '';
    const result = await uploadVehicleTyreHealthImage(data.vehicle.id, file);
    processing = false;

    if (result.status === 'ERROR' || !result.data?.tyreHealthImage) {
      errorMessage = result.error || 'Failed to upload tyre health image.';
      return;
    }

    vehicleStore.updateTyreHealthImage(data.vehicle.id, result.data.tyreHealthImage);
    toast.success('Tyre health image updated.');
    sheetStore.closeSheet();
  }

  async function restoreDefault() {
    if (!data.vehicle.id || processing) return;
    processing = true;
    errorMessage = '';
    const result = await resetVehicleTyreHealthImage(data.vehicle.id);
    processing = false;

    if (result.status === 'ERROR') {
      errorMessage = result.error || 'Failed to restore the default image.';
      return;
    }

    vehicleStore.updateTyreHealthImage(data.vehicle.id, null);
    toast.success('Default tyre health image restored.');
    sheetStore.closeSheet();
  }
</script>

<div class="space-y-5 pt-4">
  <section aria-labelledby="current-tyre-image-heading" class="space-y-2">
    <div class="flex items-center justify-between gap-3">
      <h3 id="current-tyre-image-heading" class="text-sm font-semibold">Current image</h3>
      <span class="text-muted-foreground text-xs">{isCustom ? 'Custom' : 'Default Passat'}</span>
    </div>
    <div class="bg-muted/50 flex min-h-52 items-center justify-center rounded-xl border p-4">
      <img
        src={currentImageUrl}
        alt={`${data.vehicle.make} ${data.vehicle.model} tyre board vehicle`}
        class="max-h-64 w-auto max-w-full object-contain"
        onerror={(event) => {
          const image = event.currentTarget as HTMLImageElement;
          image.onerror = null;
          image.src = withBase(TYRE_HEALTH_CAR_IMAGE);
        }}
      />
    </div>
  </section>

  <section aria-labelledby="replacement-tyre-image-heading" class="space-y-2">
    <h3 id="replacement-tyre-image-heading" class="text-sm font-semibold">Upload replacement</h3>
    <FileDropZone
      id="tyre-health-image-upload"
      bind:file
      accept="image/png,image/jpeg,image/webp"
      maxFileSize={5 * 1024 * 1024}
      placeholder="Choose a PNG, JPEG, or WebP image"
      variant="image"
      disabled={processing}
    />
    <p class="text-muted-foreground text-xs">
      For the clearest tyre layout, use a transparent top-down vehicle image. Maximum size: 5 MiB.
    </p>
  </section>

  {#if errorMessage}
    <p role="alert" class="text-destructive rounded-md border border-current/30 p-3 text-sm">
      {errorMessage}
    </p>
  {/if}

  <div class="flex flex-col gap-2 sm:flex-row">
    <Button class="min-h-11 flex-1" onclick={saveImage} disabled={!file || processing}>
      <Save class="size-4" />
      {processing ? 'Saving…' : isCustom ? 'Replace image' : 'Save image'}
    </Button>
    <Button
      variant="outline"
      class="min-h-11 flex-1"
      onclick={restoreDefault}
      disabled={!isCustom || processing}
    >
      <RotateCcw class="size-4" />
      Restore default
    </Button>
  </div>
</div>
