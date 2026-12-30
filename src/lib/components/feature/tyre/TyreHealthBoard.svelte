<script lang="ts">
  import { authStore } from '$stores/auth.svelte';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import {
    CAR_TYRE_BOARD_SLOTS,
    SPARE_TYRE_BOARD_SLOT,
    resolveTyreHealthCarImage
  } from '$lib/domain/tyre-board';
  import { withBase } from '$lib/utils';
  import { formatDate, formatDistance } from '$lib/helper/format.helper';
  import { MINIMUM_TYRE_TREAD_DEPTH_MM, type Tyre, type TyrePosition } from '$lib/domain/tyre';
  import { sheetStore } from '$stores/sheet.svelte';
  import TyreContextMenu from './TyreContextMenu.svelte';
  import TyreForm from './TyreForm.svelte';

  let {
    tyres,
    onaction,
    tyreHealthImage
  }: { tyres: Tyre[]; onaction: () => void; tyreHealthImage?: string | null } = $props();

  let carImageSource = $state('');
  let spareOpen = $state(false);
  let selectedPosition = $state<TyrePosition>('front_left');

  $effect(() => {
    carImageSource = withBase(resolveTyreHealthCarImage(tyreHealthImage));
  });

  const tyresByPosition = $derived(
    Object.fromEntries(tyres.map((tyre) => [tyre.position, tyre])) as Partial<
      Record<TyrePosition, Tyre>
    >
  );

  const spareTyre = $derived(tyresByPosition.spare);

  const CONDITION_PRIORITY: Record<Tyre['condition'], number> = {
    unsafe: 3,
    replace_soon: 2,
    monitor: 1,
    good: 0
  };

  const SHORT_CODE: Record<string, string> = {
    front_left: 'FL',
    front_right: 'FR',
    rear_left: 'RL',
    rear_right: 'RR',
    spare: 'SP'
  };

  // Keep mobile selection pointed at a fitted tyre (preferring any needing attention)
  $effect(() => {
    if (tyresByPosition[selectedPosition]) return;
    const fitted = [...CAR_TYRE_BOARD_SLOTS.map((s) => tyresByPosition[s.position]), spareTyre]
      .filter((t): t is Tyre => Boolean(t))
      .sort((a, b) => CONDITION_PRIORITY[b.condition] - CONDITION_PRIORITY[a.condition]);
    selectedPosition = fitted[0]?.position ?? 'front_left';
  });

  // Close the desktop panel if spare is removed
  $effect(() => {
    if (!spareTyre) spareOpen = false;
  });

  const selectedTyre = $derived(tyresByPosition[selectedPosition]);
  const selectedSlotLabel = $derived(
    selectedPosition === 'spare'
      ? SPARE_TYRE_BOARD_SLOT.label
      : (CAR_TYRE_BOARD_SLOTS.find((slot) => slot.position === selectedPosition)?.label ??
          words(selectedPosition))
  );

  function words(value: string): string {
    return value
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  function conditionDot(condition: Tyre['condition']): string {
    switch (condition) {
      case 'good':
        return 'bg-emerald-500 shadow-emerald-500/50';
      case 'monitor':
        return 'bg-amber-500 shadow-amber-500/50';
      case 'replace_soon':
        return 'bg-orange-500 shadow-orange-500/50';
      case 'unsafe':
        return 'bg-rose-500 shadow-rose-500/50';
    }
  }

  function conditionBar(condition: Tyre['condition']): string {
    switch (condition) {
      case 'good':
        return 'bg-emerald-500';
      case 'monitor':
        return 'bg-amber-500';
      case 'replace_soon':
        return 'bg-orange-500';
      case 'unsafe':
        return 'bg-rose-500';
    }
  }

  function conditionPill(condition: Tyre['condition']): string {
    switch (condition) {
      case 'good':
        return 'bg-emerald-500/12 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300';
      case 'monitor':
        return 'bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300';
      case 'replace_soon':
        return 'bg-orange-500/12 text-orange-700 ring-orange-500/25 dark:text-orange-300';
      case 'unsafe':
        return 'bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300';
    }
  }

  function treadPercent(treadDepthMm: number | null): number {
    if (treadDepthMm === null) return 0;
    return Math.max(6, Math.min(100, Math.round((treadDepthMm / 8) * 100)));
  }

  function slotClass(area: string): string {
    return `tyre-slot tyre-slot-${area}`;
  }

  function title(tyre: Tyre): string {
    return [tyre.manufacturer, tyre.model].filter(Boolean).join(' ');
  }

  function pressure(tyre: Tyre): string {
    return tyre.pressureValue === null
      ? '—'
      : `${tyre.pressureValue} ${tyre.pressureUnit.toUpperCase()}`;
  }

  function tread(tyre: Tyre): string {
    return tyre.treadDepthMm === null ? '—' : `${tyre.treadDepthMm} mm`;
  }

  function useDefaultCarImage(): void {
    const fallback = withBase(resolveTyreHealthCarImage(null));
    if (carImageSource !== fallback) carImageSource = fallback;
  }

  function editTyre(tyre: Tyre): void {
    sheetStore.openSheet(
      TyreForm,
      `Edit ${words(tyre.position).toLowerCase()} tyre`,
      'Update this tyre record or use Replace tyre when fitting a new tyre.',
      {
        tyre,
        onReplace: () =>
          sheetStore.openSheet(
            TyreForm,
            `Replace ${words(tyre.position).toLowerCase()} tyre`,
            'Record removal details and the new tyre fitted at this wheel.',
            { tyre, replacement: true }
          )
      }
    );
  }

  function addTyre(position: TyrePosition): void {
    sheetStore.openSheet(
      TyreForm,
      `Add ${words(position).toLowerCase()} tyre`,
      'Record the tyre currently fitted at this wheel.',
      { position }
    );
  }

  function onSpareAction(): void {
    if (spareTyre) {
      spareOpen = !spareOpen;
    } else {
      addTyre('spare');
    }
  }

  function onMobileWheelTap(position: TyrePosition): void {
    if (tyresByPosition[position]) {
      selectedPosition = position;
    } else {
      addTyre(position);
    }
  }
</script>

<!-- MOBILE VIEW (< md): True top-down TPMS stage + Selected Tyre Inspector -->
<div class="mt-3 space-y-3 md:hidden" aria-label="Active tyres positioned around the vehicle">
  <div
    class="border-border/70 bg-card/85 rounded-2xl border px-2.5 py-3 shadow-2xs backdrop-blur-xs"
  >
    <div class="mobile-tpms-grid">
      {#each CAR_TYRE_BOARD_SLOTS as slot (slot.position)}
        {@const tyre = tyresByPosition[slot.position]}
        {@const isSelected = selectedPosition === slot.position && Boolean(tyre)}
        {@const code = SHORT_CODE[slot.position]}
        {@const isLeft = slot.area.endsWith('left')}
        <div class={`mobile-slot-${slot.area} relative`}>
          {#if tyre}
            <button
              type="button"
              onclick={() => onMobileWheelTap(slot.position)}
              aria-pressed={isSelected}
              aria-label={`Inspect ${slot.label.toLowerCase()} tyre`}
              class={`relative flex w-full cursor-pointer flex-col rounded-xl border p-2 text-left transition-all duration-150 ${
                isSelected
                  ? 'border-primary bg-background ring-primary/25 shadow-xs ring-2'
                  : 'border-border/70 bg-background/70 hover:border-primary/40'
              }`}
            >
              <span
                class={`pointer-events-none absolute top-1/2 hidden h-0.5 w-2 -translate-y-1/2 rounded-full min-[370px]:block ${
                  isSelected ? 'bg-primary' : 'bg-border'
                } ${isLeft ? '-right-2' : '-left-2'}`}
                aria-hidden="true"
              ></span>
              <div class="flex items-center justify-between gap-1">
                <span class="mono text-muted-foreground text-[10px] font-semibold tracking-wider">
                  {code}
                </span>
                <span
                  class={`size-2 shrink-0 rounded-full shadow-[0_0_8px] ${conditionDot(tyre.condition)}`}
                  aria-hidden="true"
                ></span>
              </div>
              <p class="mono text-foreground mt-1 flex items-baseline gap-0.5 truncate">
                {#if tyre.pressureValue !== null}
                  <span class="text-[13px] font-semibold">{tyre.pressureValue}</span>
                  <span class="text-muted-foreground text-[9px] font-medium uppercase">
                    {tyre.pressureUnit}
                  </span>
                {:else}
                  <span class="text-muted-foreground text-xs font-medium">—</span>
                {/if}
              </p>
              <div class="mt-1 flex items-center justify-between gap-1">
                <span class="mono text-muted-foreground text-[10px] font-medium">
                  {tread(tyre)}
                </span>
              </div>
              <div class="bg-muted mt-1 h-1.5 w-full overflow-hidden rounded-full">
                {#if tyre.treadDepthMm !== null}
                  <div
                    class={`h-full rounded-full transition-all ${conditionBar(tyre.condition)}`}
                    style={`width: ${treadPercent(tyre.treadDepthMm)}%`}
                  ></div>
                {/if}
              </div>
            </button>
          {:else}
            <button
              type="button"
              onclick={() => addTyre(slot.position)}
              disabled={!authStore.canWrite}
              aria-label={`Add ${slot.label.toLowerCase()} tyre`}
              class="border-border/70 bg-muted/40 text-muted-foreground hover:border-primary/40 hover:text-foreground flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed p-2 text-center transition-colors enabled:cursor-pointer"
            >
              {#if authStore.canWrite}<Plus class="size-4" />{/if}
              <span class="mono text-[10px] font-semibold">{code}</span>
            </button>
          {/if}
        </div>
      {/each}

      <div class="mobile-slot-car flex items-center justify-center py-1">
        <img
          src={carImageSource}
          alt=""
          onerror={useDefaultCarImage}
          class="pointer-events-none h-auto max-h-48 w-auto max-w-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.28)]"
        />
      </div>
    </div>

    <!-- Clean inline Spare tyre pill below trunk -->
    <div class="mt-3 flex justify-center">
      {#if spareTyre}
        {@const spareSelected = selectedPosition === 'spare'}
        <button
          type="button"
          onclick={() => onMobileWheelTap('spare')}
          aria-pressed={spareSelected}
          aria-label="Inspect spare tyre"
          class={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
            spareSelected
              ? 'border-primary bg-background text-foreground ring-primary/25 shadow-xs ring-2'
              : 'border-border/70 bg-background/70 text-muted-foreground hover:border-primary/40 hover:text-foreground'
          }`}
        >
          <span
            class={`size-2 shrink-0 rounded-full shadow-[0_0_8px] ${conditionDot(spareTyre.condition)}`}
            aria-hidden="true"
          ></span>
          <span>{SPARE_TYRE_BOARD_SLOT.label}</span>
          <span class="mono text-foreground">{pressure(spareTyre)}</span>
          {#if spareTyre.treadDepthMm !== null}
            <span class="text-muted-foreground">·</span>
            <span class="mono text-muted-foreground">{tread(spareTyre)}</span>
          {/if}
        </button>
      {:else if authStore.canWrite}
        <button
          type="button"
          onclick={() => addTyre('spare')}
          aria-label="Add spare tyre"
          class="border-border/70 bg-muted/40 text-muted-foreground hover:border-primary/40 hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed px-3.5 py-1.5 text-xs font-medium transition-colors"
        >
          <Plus class="size-3.5" />
          <span>Add spare tyre</span>
        </button>
      {/if}
    </div>
  </div>

  <!-- Selected Tyre Inspector Card -->
  {#if selectedTyre}
    <article
      id="mobile-tyre-inspector"
      class="border-border/70 bg-card/90 rounded-2xl border p-4 shadow-2xs backdrop-blur-xs"
    >
      <div class="border-border/50 flex items-start justify-between gap-3 border-b pb-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-foreground text-[15px] font-semibold tracking-[-0.015em]">
              {selectedSlotLabel}
            </h4>
            <span
              class={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${conditionPill(selectedTyre.condition)}`}
            >
              <span
                class={`size-1.5 rounded-full ${conditionBar(selectedTyre.condition)}`}
                aria-hidden="true"
              ></span>
              {words(selectedTyre.condition)}
            </span>
          </div>
          <p class="text-muted-foreground mt-0.5 truncate text-xs">
            {title(selectedTyre)}
          </p>
        </div>
        <div class="flex shrink-0 items-center gap-1">
          {#if authStore.canChange(selectedTyre)}
            <button
              type="button"
              class="border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none"
              aria-label={`Edit ${selectedSlotLabel.toLowerCase()} tyre`}
              onclick={() => editTyre(selectedTyre)}
            >
              <Pencil class="size-4" />
            </button>
          {/if}
          <TyreContextMenu tyre={selectedTyre} {onaction} />
        </div>
      </div>

      <div class="mt-3.5 grid grid-cols-2 gap-3">
        <div class="bg-muted/40 border-border/50 rounded-xl border p-3">
          <p class="text-muted-foreground text-[10px] font-medium tracking-wider uppercase">
            Pressure
          </p>
          <p class="mono text-foreground mt-1 text-base font-semibold">
            {pressure(selectedTyre)}
          </p>
        </div>
        <div class="bg-muted/40 border-border/50 rounded-xl border p-3">
          <p class="text-muted-foreground text-[10px] font-medium tracking-wider uppercase">
            Tread depth
          </p>
          <p class="mono text-foreground mt-1 text-base font-semibold">
            {tread(selectedTyre)}
          </p>
        </div>
      </div>

      {#if selectedTyre.treadDepthMm !== null}
        <div class="mt-3 space-y-1.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-muted-foreground font-medium">Tread wear</span>
            <span class="mono text-muted-foreground">
              Min {MINIMUM_TYRE_TREAD_DEPTH_MM} mm
            </span>
          </div>
          <div class="bg-muted relative h-2 w-full overflow-hidden rounded-full">
            <div
              class={`h-full rounded-full transition-all ${conditionBar(selectedTyre.condition)}`}
              style={`width: ${treadPercent(selectedTyre.treadDepthMm)}%`}
            ></div>
            <span
              class="bg-foreground/45 pointer-events-none absolute inset-y-0 w-0.5"
              style={`left: ${(MINIMUM_TYRE_TREAD_DEPTH_MM / 8) * 100}%`}
              aria-hidden="true"
            ></span>
          </div>
        </div>
      {/if}

      {#if selectedTyre.size || selectedTyre.dotCode || selectedTyre.fittedDate || selectedTyre.fittedOdometer !== null}
        <div class="border-border/50 mt-3 flex flex-wrap gap-1.5 border-t pt-3">
          {#if selectedTyre.size}
            <span
              class="mono bg-muted/60 text-foreground border-border/50 rounded-md border px-2 py-0.5 text-[11px] font-medium"
            >
              {selectedTyre.size}
            </span>
          {/if}
          {#if selectedTyre.fittedDate}
            <span
              class="mono bg-muted/60 text-muted-foreground border-border/50 rounded-md border px-2 py-0.5 text-[11px]"
            >
              Fitted {formatDate(selectedTyre.fittedDate)}
            </span>
          {/if}
          {#if selectedTyre.fittedOdometer !== null}
            <span
              class="mono bg-muted/60 text-muted-foreground border-border/50 rounded-md border px-2 py-0.5 text-[11px]"
            >
              {formatDistance(selectedTyre.fittedOdometer)}
            </span>
          {/if}
          {#if selectedTyre.dotCode}
            <span
              class="mono bg-muted/60 text-muted-foreground border-border/50 rounded-md border px-2 py-0.5 text-[11px]"
            >
              DOT {selectedTyre.dotCode}
            </span>
          {/if}
        </div>
      {/if}
    </article>
  {:else}
    <p class="text-muted-foreground text-center text-xs">
      {authStore.canWrite ? 'Tap any wheel above to log a tyre' : 'No tyres recorded'}
    </p>
  {/if}
</div>

<!-- TABLET / DESKTOP VIEW (>= md): 4-corner board around the vehicle -->
<div
  class="tyre-board border-border/70 bg-card/60 mt-4 hidden overflow-hidden rounded-2xl border px-5 py-8 shadow-2xs backdrop-blur-xs md:grid lg:px-7 lg:py-10"
  aria-label="Active tyres positioned around the vehicle"
>
  {#each CAR_TYRE_BOARD_SLOTS as slot (slot.position)}
    {@const tyre = tyresByPosition[slot.position]}
    <article class={slotClass(slot.area)}>
      {#if tyre}
        <div
          class="border-border/70 bg-card/90 hover:border-primary/40 rounded-2xl border p-4 shadow-2xs transition-all duration-150 hover:shadow-sm"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span
                  class={`size-2.5 shrink-0 rounded-full shadow-[0_0_9px] ${conditionDot(tyre.condition)}`}
                  aria-hidden="true"
                ></span>
                <h4 class="text-foreground truncate text-[15px] font-semibold tracking-[-0.015em]">
                  {slot.label}
                </h4>
              </div>
              <p class="text-muted-foreground mt-0.5 truncate text-xs">{title(tyre)}</p>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              {#if authStore.canChange(tyre)}
                <button
                  type="button"
                  class="border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  aria-label={`Edit ${slot.label.toLowerCase()} tyre`}
                  onclick={() => editTyre(tyre)}
                >
                  <Pencil class="size-4" />
                </button>
              {/if}
              <TyreContextMenu {tyre} {onaction} />
            </div>
          </div>
          <dl class="mt-4 grid grid-cols-3 divide-x">
            <div class="min-w-0 pe-2">
              <dd class="mono truncate text-xs font-semibold sm:text-sm">{pressure(tyre)}</dd>
              <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
                Pressure
              </dt>
            </div>
            <div class="min-w-0 px-2">
              <dd class="mono truncate text-xs font-semibold sm:text-sm">{tread(tyre)}</dd>
              <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
                Tread
              </dt>
            </div>
            <div class="min-w-0 ps-2">
              <dd class="truncate text-xs font-semibold sm:text-sm">{words(tyre.condition)}</dd>
              <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
                Condition
              </dt>
            </div>
          </dl>
          {#if tyre.treadDepthMm !== null}
            <div class="bg-muted relative mt-3 h-1.5 w-full overflow-hidden rounded-full">
              <div
                class={`h-full rounded-full ${conditionBar(tyre.condition)}`}
                style={`width: ${treadPercent(tyre.treadDepthMm)}%`}
              ></div>
              <span
                class="bg-foreground/40 pointer-events-none absolute inset-y-0 w-0.5"
                style={`left: ${(MINIMUM_TYRE_TREAD_DEPTH_MM / 8) * 100}%`}
                aria-hidden="true"
              ></span>
            </div>
          {/if}
        </div>
      {:else}
        <button
          type="button"
          class="border-border/70 bg-muted/35 text-muted-foreground hover:border-primary/40 hover:bg-muted/60 focus-visible:ring-ring flex min-h-32 w-full flex-col items-center justify-center rounded-2xl border border-dashed p-4 text-center transition-colors focus-visible:ring-2 focus-visible:outline-none enabled:cursor-pointer"
          onclick={() => addTyre(slot.position)}
          disabled={!authStore.canWrite}
        >
          {#if authStore.canWrite}<Plus class="mb-2 size-5" />{/if}
          <span class="text-foreground text-sm font-semibold">{slot.label}</span>
          <span class="mt-1 text-xs">{authStore.canWrite ? 'Add tyre' : 'No tyre recorded'}</span>
        </button>
      {/if}
    </article>
  {/each}

  <div class="tyre-car flex flex-col items-center justify-center gap-4">
    <img
      src={carImageSource}
      alt=""
      onerror={useDefaultCarImage}
      class="pointer-events-none h-auto max-h-104 w-auto max-w-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.28)]"
    />

    {#if spareTyre || authStore.canWrite}
      <button
        type="button"
        class="border-border/70 bg-background/90 hover:bg-background focus-visible:ring-ring inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-xs backdrop-blur-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
        aria-label={spareTyre
          ? spareOpen
            ? 'Hide spare tyre'
            : 'Show spare tyre'
          : 'Add spare tyre'}
        aria-expanded={spareTyre ? spareOpen : undefined}
        aria-controls="spare-tyre-panel"
        onclick={onSpareAction}
      >
        {#if spareTyre}
          <span
            class={`size-2 rounded-full ${conditionDot(spareTyre.condition)}`}
            aria-hidden="true"
          ></span>
          <span>{spareOpen ? 'Hide spare' : 'Spare'}</span>
        {:else}
          <Plus class="size-3.5" />
          <span>Add spare</span>
        {/if}
      </button>
    {/if}
  </div>

  {#if spareOpen && spareTyre}
    <article id="spare-tyre-panel" class="tyre-spare mx-auto w-full max-w-md">
      <div class="border-border/70 bg-card/90 rounded-2xl border p-4 shadow-xs">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span
                class={`size-2.5 shrink-0 rounded-full shadow-[0_0_9px] ${conditionDot(spareTyre.condition)}`}
                aria-hidden="true"
              ></span>
              <h4 class="text-foreground truncate text-[15px] font-semibold tracking-[-0.015em]">
                {SPARE_TYRE_BOARD_SLOT.label}
              </h4>
            </div>
            <p class="text-muted-foreground mt-0.5 truncate text-xs">{title(spareTyre)}</p>
          </div>
          <div class="flex shrink-0 items-center gap-1">
            {#if authStore.canChange(spareTyre)}
              <button
                type="button"
                class="border-border/70 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:ring-2 focus-visible:outline-none"
                aria-label="Edit spare tyre"
                onclick={() => editTyre(spareTyre)}
              >
                <Pencil class="size-4" />
              </button>
            {/if}
            <TyreContextMenu tyre={spareTyre} {onaction} />
          </div>
        </div>
        <dl class="mt-4 grid grid-cols-3 divide-x">
          <div class="min-w-0 pe-2">
            <dd class="mono truncate text-xs font-semibold sm:text-sm">{pressure(spareTyre)}</dd>
            <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
              Pressure
            </dt>
          </div>
          <div class="min-w-0 px-2">
            <dd class="mono truncate text-xs font-semibold sm:text-sm">{tread(spareTyre)}</dd>
            <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
              Tread
            </dt>
          </div>
          <div class="min-w-0 ps-2">
            <dd class="truncate text-xs font-semibold sm:text-sm">{words(spareTyre.condition)}</dd>
            <dt class="text-muted-foreground mt-1 text-[0.62rem] tracking-wider uppercase">
              Condition
            </dt>
          </div>
        </dl>
      </div>
    </article>
  {/if}
</div>

<style>
  .mobile-tpms-grid {
    display: grid;
    grid-template-areas:
      'front-left car front-right'
      'rear-left car rear-right';
    grid-template-columns: minmax(0, 1fr) minmax(4.75rem, 6.25rem) minmax(0, 1fr);
    grid-template-rows: auto auto;
    align-items: center;
    gap: 0.625rem 0.375rem;
  }
  .mobile-slot-front-left {
    grid-area: front-left;
  }
  .mobile-slot-front-right {
    grid-area: front-right;
  }
  .mobile-slot-rear-left {
    grid-area: rear-left;
  }
  .mobile-slot-rear-right {
    grid-area: rear-right;
  }
  .mobile-slot-car {
    grid-area: car;
  }

  .tyre-board {
    grid-template-areas:
      'front-left car front-right'
      'rear-left car rear-right'
      'spare spare spare';
    grid-template-columns: minmax(13rem, 1fr) minmax(9.5rem, 12.5rem) minmax(13rem, 1fr);
    grid-template-rows: 1fr 1fr auto;
    align-items: center;
    gap: 1.5rem;
    min-height: 32rem;
  }
  .tyre-slot-front-left {
    grid-area: front-left;
  }
  .tyre-slot-front-right {
    grid-area: front-right;
  }
  .tyre-slot-rear-left {
    grid-area: rear-left;
  }
  .tyre-slot-rear-right {
    grid-area: rear-right;
  }
  .tyre-car {
    grid-area: car;
    align-self: stretch;
  }
  .tyre-spare {
    grid-area: spare;
  }
</style>
