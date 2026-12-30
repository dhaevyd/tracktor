<script lang="ts">
  import Calendar1 from '@lucide/svelte/icons/calendar-1';
  import CircleGauge from '@lucide/svelte/icons/circle-gauge';
  import Gauge from '@lucide/svelte/icons/gauge';
  import Ruler from '@lucide/svelte/icons/ruler';
  import Tag from '@lucide/svelte/icons/tag';
  import { toast } from 'svelte-sonner';

  import { Label } from '$lib/components/ui/label/index.js';
  import Input from '$appui/input.svelte';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import Button from '$ui/button/button.svelte';
  import {
    applyTyreTreadCondition,
    getTyrePositions,
    getTyreTreadCondition,
    GOOD_TYRE_TREAD_DEPTH_MM,
    MINIMUM_TYRE_TREAD_DEPTH_MM,
    MONITOR_TYRE_TREAD_DEPTH_MM,
    tyreSchema,
    type Tyre,
    type TyrePosition
  } from '$lib/domain/tyre';
  import { replaceTyre, saveTyre } from '$lib/services/tyre.service';
  import * as Select from '$ui/select/index.js';
  import { Textarea } from '$ui/textarea';
  import { sheetStore } from '$stores/sheet.svelte';
  import { tyreStore } from '$stores/tyre.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';

  type TyreFormData =
    | Tyre
    | { tyre: Tyre; replacement: true }
    | { tyre: Tyre; onReplace: () => void }
    | { position: TyrePosition };

  interface FormState {
    position: TyrePosition;
    manufacturer: string;
    model: string;
    size: string;
    dotCode: string;
    manufacturedDate: string;
    fittedDate: string;
    fittedOdometer: number | '';
    treadDepthMm: number | '';
    pressureValue: number | '';
    pressureUnit: Tyre['pressureUnit'];
    condition: Tyre['condition'];
    cost: number | '';
    notes: string;
    replacementDate: string;
    replacementOdometer: number | '';
    replacementReason: string;
  }

  let { data }: { data?: TyreFormData } = $props();
  let processing = $state(false);
  let formState = $state<FormState>(emptyForm());

  const isReplacement = $derived(Boolean(data && 'replacement' in data));
  const sourceTyre = $derived(
    data && 'tyre' in data ? data.tyre : data && 'id' in data ? data : undefined
  );
  const replaceAction = $derived(data && 'onReplace' in data ? data.onReplace : undefined);
  const presetPosition = $derived(
    data && 'position' in data && !('id' in data) ? data.position : undefined
  );
  const selectedVehicle = $derived(
    vehicleStore.vehicles?.find((vehicle) => vehicle.id === vehicleStore.selectedId)
  );
  const positions = $derived(getTyrePositions(selectedVehicle?.wheelLayout ?? 'car'));
  const treadCondition = $derived(
    typeof formState.treadDepthMm === 'number'
      ? getTyreTreadCondition(formState.treadDepthMm)
      : null
  );

  function today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function emptyForm(): FormState {
    return {
      position: 'front_left',
      manufacturer: '',
      model: '',
      size: '',
      dotCode: '',
      manufacturedDate: '',
      fittedDate: today(),
      fittedOdometer: '',
      treadDepthMm: '',
      pressureValue: '',
      pressureUnit: 'psi',
      condition: 'good',
      cost: '',
      notes: '',
      replacementDate: today(),
      replacementOdometer: '',
      replacementReason: ''
    };
  }

  function positionLabel(position: TyrePosition): string {
    return position
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  function conditionLabel(condition: Tyre['condition']): string {
    return condition
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  function treadGuidance(condition: Tyre['condition']): string {
    switch (condition) {
      case 'good':
        return `${GOOD_TYRE_TREAD_DEPTH_MM} mm or above.`;
      case 'monitor':
        return `${MONITOR_TYRE_TREAD_DEPTH_MM} mm to under ${GOOD_TYRE_TREAD_DEPTH_MM} mm. Check regularly.`;
      case 'replace_soon':
        return `${MINIMUM_TYRE_TREAD_DEPTH_MM} mm to under ${MONITOR_TYRE_TREAD_DEPTH_MM} mm. Replace soon.`;
      case 'unsafe':
        return `Below ${MINIMUM_TYRE_TREAD_DEPTH_MM} mm. Unsafe—replace immediately.`;
    }
  }

  function optionalText(value: string): string | null {
    return value.trim() || null;
  }

  function optionalNumber(value: number | ''): number | null {
    return value === '' ? null : value;
  }

  function initializeForm(tyre?: Tyre): void {
    const fallbackPosition = positions[0] ?? 'front_left';
    if (!tyre || isReplacement) {
      formState = {
        ...emptyForm(),
        position: tyre?.position ?? presetPosition ?? fallbackPosition,
        fittedOdometer: tyre?.fittedOdometer ?? selectedVehicle?.odometer ?? '',
        replacementOdometer: selectedVehicle?.odometer ?? tyre?.fittedOdometer ?? ''
      };
      return;
    }

    formState = {
      position: tyre.position,
      manufacturer: tyre.manufacturer,
      model: tyre.model ?? '',
      size: tyre.size ?? '',
      dotCode: tyre.dotCode ?? '',
      manufacturedDate: tyre.manufacturedDate ?? '',
      fittedDate: tyre.fittedDate,
      fittedOdometer: tyre.fittedOdometer ?? '',
      treadDepthMm: tyre.treadDepthMm ?? '',
      pressureValue: tyre.pressureValue ?? '',
      pressureUnit: tyre.pressureUnit,
      condition: tyre.condition,
      cost: tyre.cost ?? '',
      notes: tyre.notes ?? '',
      replacementDate: tyre.replacementDate ?? today(),
      replacementOdometer: tyre.replacementOdometer ?? '',
      replacementReason: tyre.replacementReason ?? ''
    };
  }

  function tyreInput(): Tyre {
    return {
      id: isReplacement ? null : (sourceTyre?.id ?? null),
      vehicleId: vehicleStore.selectedId ?? '',
      position: formState.position,
      manufacturer: formState.manufacturer,
      model: optionalText(formState.model),
      size: optionalText(formState.size),
      dotCode: optionalText(formState.dotCode),
      manufacturedDate: formState.manufacturedDate || null,
      fittedDate: formState.fittedDate,
      fittedOdometer: optionalNumber(formState.fittedOdometer),
      treadDepthMm: optionalNumber(formState.treadDepthMm),
      pressureValue: optionalNumber(formState.pressureValue),
      pressureUnit: formState.pressureUnit,
      condition: applyTyreTreadCondition(
        optionalNumber(formState.treadDepthMm),
        formState.condition
      ),
      status: sourceTyre?.status ?? 'active',
      replacementDate: sourceTyre?.replacementDate ?? null,
      replacementOdometer: sourceTyre?.replacementOdometer ?? null,
      replacementReason: sourceTyre?.replacementReason ?? null,
      cost: optionalNumber(formState.cost),
      notes: optionalText(formState.notes)
    };
  }

  async function submit(): Promise<void> {
    const parsed = tyreSchema.safeParse(tyreInput());
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please check the tyre details.');
      return;
    }

    processing = true;
    try {
      if (isReplacement) {
        if (!sourceTyre?.id) {
          toast.error('The tyre must be saved before it can be replaced.');
          return;
        }
        if (
          !formState.replacementDate ||
          formState.replacementOdometer === '' ||
          !formState.replacementReason.trim()
        ) {
          toast.error('Replacement date, odometer, and reason are required.');
          return;
        }

        const newTyre = {
          position: sourceTyre.position,
          manufacturer: parsed.data.manufacturer,
          model: parsed.data.model,
          size: parsed.data.size,
          dotCode: parsed.data.dotCode,
          manufacturedDate: parsed.data.manufacturedDate,
          fittedDate: parsed.data.fittedDate,
          fittedOdometer: parsed.data.fittedOdometer,
          treadDepthMm: parsed.data.treadDepthMm,
          pressureValue: parsed.data.pressureValue,
          pressureUnit: parsed.data.pressureUnit,
          condition: parsed.data.condition,
          cost: parsed.data.cost,
          notes: parsed.data.notes
        };
        const result = await replaceTyre(parsed.data.vehicleId, sourceTyre.id, {
          replacementDate: formState.replacementDate,
          replacementOdometer: formState.replacementOdometer,
          replacementReason: formState.replacementReason.trim(),
          newTyre
        });
        if (result.status === 'ERROR') {
          toast.error(result.error ?? 'Failed to replace tyre.');
          return;
        }
        toast.success('Tyre replaced successfully.');
      } else {
        const result = await saveTyre(parsed.data);
        if (result.status === 'ERROR') {
          toast.error(result.error ?? 'Failed to save tyre.');
          return;
        }
        toast.success(sourceTyre ? 'Tyre updated successfully.' : 'Tyre added successfully.');
      }

      sheetStore.closeSheet(() => tyreStore.refreshTyres());
    } finally {
      processing = false;
    }
  }

  $effect(() => {
    const enforcedCondition = applyTyreTreadCondition(
      optionalNumber(formState.treadDepthMm),
      formState.condition
    );
    if (enforcedCondition !== formState.condition) {
      formState.condition = enforcedCondition;
    }
  });

  $effect(() => {
    vehicleStore.selectedId;
    selectedVehicle?.wheelLayout;
    initializeForm(sourceTyre);
  });
</script>

<form
  id="tyre-form"
  onsubmit={(event) => {
    event.preventDefault();
    void submit();
  }}
>
  <fieldset class="flex flex-col gap-4" disabled={processing}>
    {#if isReplacement}
      <div class="bg-muted/50 grid gap-4 rounded-lg border p-4">
        <h3 class="font-semibold">Replacement details</h3>
        <div>
          <Label>Replacement date</Label>
          <Input bind:value={formState.replacementDate} icon={Calendar1} type="date" required />
        </div>
        <div>
          <Label>Replacement odometer</Label>
          <Input
            bind:value={formState.replacementOdometer}
            icon={CircleGauge}
            type="number"
            min="0"
            step="1"
            required
          />
        </div>
        <div>
          <Label>Replacement reason</Label>
          <Textarea bind:value={formState.replacementReason} class="resize-none" required />
        </div>
      </div>
    {/if}

    <div>
      <Label>Position</Label>
      <Select.Root
        bind:value={formState.position}
        type="single"
        disabled={isReplacement || Boolean(sourceTyre)}
      >
        <Select.Trigger class="w-full">
          {positionLabel(formState.position)}
        </Select.Trigger>
        <Select.Content>
          {#each positions as position}
            <Select.Item value={position}>{positionLabel(position)}</Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
      {#if isReplacement || sourceTyre}
        <p class="text-muted-foreground mt-1 text-xs">
          {isReplacement
            ? 'A replacement keeps the same wheel position.'
            : 'The wheel position stays fixed while editing.'}
        </p>
      {/if}
    </div>

    <div>
      <Label>Manufacturer</Label>
      <Input bind:value={formState.manufacturer} icon={Tag} maxlength={100} required />
    </div>
    <div>
      <Label>Model</Label>
      <Input bind:value={formState.model} />
    </div>
    <div>
      <Label>Size</Label>
      <Input bind:value={formState.size} icon={Ruler} />
    </div>
    <div>
      <Label>DOT code</Label>
      <Input bind:value={formState.dotCode} />
    </div>
    <div>
      <Label>Manufactured date</Label>
      <Input bind:value={formState.manufacturedDate} icon={Calendar1} type="date" />
    </div>
    <div>
      <Label>Fitted date</Label>
      <Input bind:value={formState.fittedDate} icon={Calendar1} type="date" required />
    </div>
    <div>
      <Label>Fitted odometer</Label>
      <Input
        bind:value={formState.fittedOdometer}
        icon={CircleGauge}
        type="number"
        min="0"
        step="1"
      />
    </div>
    <div>
      <Label>Tread depth (mm)</Label>
      <Input bind:value={formState.treadDepthMm} icon={Ruler} type="number" min="0.1" step="0.1" />
      {#if treadCondition}
        <p
          class:text-destructive={treadCondition === 'unsafe'}
          class:text-amber-500={treadCondition === 'replace_soon'}
          class:text-yellow-500={treadCondition === 'monitor'}
          class:text-emerald-500={treadCondition === 'good'}
          class="mt-1.5 text-xs font-medium"
          role={treadCondition === 'unsafe' ? 'alert' : undefined}
        >
          Tread health: {conditionLabel(treadCondition)} — {treadGuidance(treadCondition)}
        </p>
      {/if}
    </div>
    <div class="grid grid-cols-[1fr_8rem] gap-3">
      <div>
        <Label>Pressure</Label>
        <Input
          bind:value={formState.pressureValue}
          icon={Gauge}
          type="number"
          min="0.1"
          step="0.1"
        />
      </div>
      <div>
        <Label>Unit</Label>
        <Select.Root bind:value={formState.pressureUnit} type="single">
          <Select.Trigger class="w-full">{formState.pressureUnit.toUpperCase()}</Select.Trigger>
          <Select.Content>
            <Select.Item value="psi">PSI</Select.Item>
            <Select.Item value="bar">Bar</Select.Item>
          </Select.Content>
        </Select.Root>
      </div>
    </div>
    <div>
      <Label>Condition</Label>
      <Select.Root bind:value={formState.condition} type="single">
        <Select.Trigger class="w-full">{conditionLabel(formState.condition)}</Select.Trigger>
        <Select.Content>
          <Select.Item value="good">Good</Select.Item>
          <Select.Item value="monitor">Monitor</Select.Item>
          <Select.Item value="replace_soon">Replace soon</Select.Item>
          <Select.Item value="unsafe">Unsafe</Select.Item>
        </Select.Content>
      </Select.Root>
    </div>
    <div>
      <Label>Cost</Label>
      <Input bind:value={formState.cost} type="number" min="0" step="0.01" />
    </div>
    <div>
      <Label>Notes</Label>
      <Textarea bind:value={formState.notes} class="resize-none" placeholder="Optional notes" />
    </div>

    <SubmitButton
      {processing}
      loadingText={isReplacement ? 'Replacing…' : 'Saving…'}
      class="w-full"
    >
      {isReplacement ? 'Replace tyre' : 'Save tyre'}
    </SubmitButton>

    {#if sourceTyre && replaceAction && !isReplacement && sourceTyre.status === 'active'}
      <Button type="button" variant="outline" class="w-full" onclick={replaceAction}>
        Replace this tyre
      </Button>
    {/if}
  </fieldset>
</form>
