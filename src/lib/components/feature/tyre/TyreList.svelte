<script lang="ts">
  import { authStore } from '$stores/auth.svelte';
  import Banknote from '@lucide/svelte/icons/banknote';
  import Calendar from '@lucide/svelte/icons/calendar';
  import CircleGauge from '@lucide/svelte/icons/circle-gauge';
  import FileText from '@lucide/svelte/icons/file-text';
  import Gauge from '@lucide/svelte/icons/gauge';
  import Hash from '@lucide/svelte/icons/hash';
  import Ruler from '@lucide/svelte/icons/ruler';
  import Tag from '@lucide/svelte/icons/tag';
  import Disc3 from '@lucide/svelte/icons/disc-3';
  import Settings from '@lucide/svelte/icons/settings';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';

  import FeatureRecordCard from '$appui/FeatureRecordCard.svelte';
  import FeatureRecordCardSkeleton from '$appui/FeatureRecordCardSkeleton.svelte';
  import RecordDetailItem from '$appui/RecordDetailItem.svelte';
  import ResourceState from '$appui/ResourceState.svelte';
  import type { Tyre, TyrePosition } from '$lib/domain/tyre';
  import { formatCurrency, formatDate } from '$lib/helper/format.helper';
  import Badge from '$ui/badge/badge.svelte';
  import { tyreStore } from '$stores/tyre.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { sheetStore } from '$stores/sheet.svelte';

  import TyreContextMenu from './TyreContextMenu.svelte';
  import TyreHealthBoard from './TyreHealthBoard.svelte';
  import TyreImageSettings from './TyreImageSettings.svelte';

  const replacementHistory = $derived(tyreStore.tyres.filter((tyre) => tyre.status === 'replaced'));
  const selectedVehicle = $derived(
    vehicleStore.vehicles?.find((vehicle) => vehicle.id === vehicleStore.selectedId)
  );

  function words(value: string): string {
    return value
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  function positionLabel(position: TyrePosition): string {
    return words(position);
  }

  function conditionClass(condition: Tyre['condition']): string {
    switch (condition) {
      case 'good':
        return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
      case 'monitor':
        return 'border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300';
      case 'replace_soon':
        return 'border-orange-500/30 bg-orange-500/15 text-orange-700 dark:text-orange-300';
      case 'unsafe':
        return 'border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-300';
    }
  }

  function tyreTitle(tyre: Tyre): string {
    return [tyre.manufacturer, tyre.model].filter(Boolean).join(' ');
  }

  $effect(() => {
    if (vehicleStore.selectedId) {
      void tyreStore.refreshTyres();
    } else {
      tyreStore.tyres = [];
      tyreStore.error = undefined;
    }
  });
</script>

{#if tyreStore.processing}
  <FeatureRecordCardSkeleton containerId="tyre-list-skeleton" />
{:else if tyreStore.error}
  <ResourceState state="error" message={tyreStore.error} />
{:else if !selectedVehicle}
  <ResourceState state="info" message="Select a vehicle to view tyre health." />
{:else if tyreStore.tyres.length === 0 && selectedVehicle.wheelLayout === 'motorcycle'}
  <ResourceState state="empty" message="No tyre records found for this vehicle." />
{:else}
  <section aria-labelledby="active-tyres-heading">
    <div class="mt-1 flex items-center justify-between gap-3">
      <h3
        id="active-tyres-heading"
        class="text-foreground text-[15px] font-semibold tracking-[-0.015em] lg:text-base"
      >
        Active tyres
      </h3>
      <div class="flex items-center gap-2">
        <Badge variant="secondary" class="mono rounded-full px-2.5 py-0.5 text-xs">
          {tyreStore.activeTyres.length} fitted
        </Badge>
        {#if authStore.canChange(selectedVehicle) && selectedVehicle.wheelLayout !== 'motorcycle'}
          <button
            type="button"
            class="border-border/70 bg-card/80 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border shadow-2xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label="Configure tyre health vehicle image"
            title="Tyre health image settings"
            onclick={() =>
              sheetStore.openSheet(
                TyreImageSettings,
                'Tyre health vehicle image',
                `Choose the image shown between the tyres for ${selectedVehicle?.make} ${selectedVehicle?.model}.`,
                { vehicle: selectedVehicle }
              )}
          >
            <Settings class="size-4" />
          </button>
        {/if}
      </div>
    </div>

    {#if selectedVehicle.wheelLayout !== 'motorcycle'}
      <TyreHealthBoard
        tyres={tyreStore.activeTyres}
        tyreHealthImage={selectedVehicle.tyreHealthImage}
        onaction={() => tyreStore.refreshTyres()}
      />
    {:else if tyreStore.activeTyres.length === 0}
      <div class="mt-4">
        <ResourceState state="info" message="No active tyres are recorded." />
      </div>
    {:else}
      {#each tyreStore.activeTyres as tyre (tyre.id)}
        {@render tyreCard(tyre)}
      {/each}
    {/if}
  </section>

  <section class="mt-8 border-t pt-6" aria-labelledby="tyre-history-heading">
    <div class="flex items-center justify-between gap-3">
      <div>
        <h3 id="tyre-history-heading" class="text-lg font-semibold">Replacement history</h3>
        <p class="text-muted-foreground text-sm">Tyres previously removed from this vehicle.</p>
      </div>
      <Badge variant="outline">{replacementHistory.length} replaced</Badge>
    </div>

    {#if replacementHistory.length === 0}
      <div class="mt-4">
        <ResourceState state="info" message="No tyre replacements have been recorded yet." />
      </div>
    {:else}
      {#each replacementHistory as tyre (tyre.id)}
        {@render replacementTyreCard(tyre)}
      {/each}
    {/if}
  </section>
{/if}

{#snippet replacementTyreCard(tyre: Tyre)}
  <article
    id="tyre-item-{tyre.id}"
    class="tyre-item border-border/70 bg-card/85 hover:border-primary/40 mt-3 rounded-xl border px-4 py-3.5 shadow-2xs transition-all duration-150 hover:shadow-sm"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h4 class="text-sm font-semibold">{positionLabel(tyre.position)}</h4>
          <Badge variant="secondary">Replaced</Badge>
          <Badge variant="outline" class={conditionClass(tyre.condition)}>
            {words(tyre.condition)}
          </Badge>
        </div>
        <p class="text-muted-foreground mt-1 truncate text-sm">{tyreTitle(tyre)}</p>
      </div>
      <div class="shrink-0">
        <TyreContextMenu {tyre} onaction={() => tyreStore.refreshTyres()} />
      </div>
    </div>

    <dl class="mt-3 grid grid-cols-3 gap-2">
      <div class="min-w-0">
        <dt class="text-muted-foreground text-[0.65rem] font-medium tracking-wide uppercase">
          Replaced
        </dt>
        <dd class="mt-0.5 truncate text-xs font-semibold">
          {tyre.replacementDate ? formatDate(tyre.replacementDate) : '-'}
        </dd>
      </div>
      <div class="min-w-0">
        <dt class="text-muted-foreground text-[0.65rem] font-medium tracking-wide uppercase">
          Odometer
        </dt>
        <dd class="mt-0.5 truncate text-xs font-semibold">{tyre.replacementOdometer ?? '-'}</dd>
      </div>
      <div class="min-w-0">
        <dt class="text-muted-foreground text-[0.65rem] font-medium tracking-wide uppercase">
          Tread
        </dt>
        <dd class="mt-0.5 truncate text-xs font-semibold">
          {tyre.treadDepthMm === null ? '-' : `${tyre.treadDepthMm} mm`}
        </dd>
      </div>
    </dl>

    <details class="group mt-3 border-t pt-1">
      <summary
        class="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-sm text-sm font-medium focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden"
      >
        <span>All tyre details</span>
        <ChevronDown class="size-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <dl class="grid grid-cols-2 gap-x-4 gap-y-3 pt-2 pb-2 sm:grid-cols-3 lg:grid-cols-4">
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Position</dt>
          <dd class="text-sm font-medium break-words">{positionLabel(tyre.position)}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Manufacturer</dt>
          <dd class="text-sm font-medium break-words">{tyre.manufacturer}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Model</dt>
          <dd class="text-sm font-medium break-words">{tyre.model ?? '-'}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Size</dt>
          <dd class="text-sm font-medium break-words">{tyre.size ?? '-'}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">DOT code</dt>
          <dd class="text-sm font-medium break-words">{tyre.dotCode ?? '-'}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Manufactured</dt>
          <dd class="text-sm font-medium break-words">
            {tyre.manufacturedDate ? formatDate(tyre.manufacturedDate) : '-'}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Fitted date</dt>
          <dd class="text-sm font-medium break-words">{formatDate(tyre.fittedDate)}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Fitted odometer</dt>
          <dd class="text-sm font-medium break-words">{tyre.fittedOdometer ?? '-'}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Tread depth</dt>
          <dd class="text-sm font-medium break-words">
            {tyre.treadDepthMm === null ? '-' : `${tyre.treadDepthMm} mm`}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Pressure</dt>
          <dd class="text-sm font-medium break-words">
            {tyre.pressureValue === null
              ? '-'
              : `${tyre.pressureValue} ${tyre.pressureUnit.toUpperCase()}`}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Condition</dt>
          <dd class="text-sm font-medium break-words">{words(tyre.condition)}</dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Cost</dt>
          <dd class="text-sm font-medium break-words">
            {tyre.cost === null ? '-' : formatCurrency(tyre.cost)}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Replacement date</dt>
          <dd class="text-sm font-medium break-words">
            {tyre.replacementDate ? formatDate(tyre.replacementDate) : '-'}
          </dd>
        </div>
        <div class="min-w-0">
          <dt class="text-muted-foreground text-xs">Replacement odometer</dt>
          <dd class="text-sm font-medium break-words">{tyre.replacementOdometer ?? '-'}</dd>
        </div>
        <div class="col-span-2 min-w-0 sm:col-span-3 lg:col-span-2">
          <dt class="text-muted-foreground text-xs">Replacement reason</dt>
          <dd class="text-sm font-medium break-words">{tyre.replacementReason ?? '-'}</dd>
        </div>
        <div class="col-span-2 min-w-0 sm:col-span-3 lg:col-span-2">
          <dt class="text-muted-foreground text-xs">Notes</dt>
          <dd class="text-sm font-medium break-words">{tyre.notes ?? '-'}</dd>
        </div>
      </dl>
    </details>
  </article>
{/snippet}

{#snippet tyreCard(tyre: Tyre)}
  <FeatureRecordCard
    id="tyre-item-{tyre.id}"
    class="tyre-item"
    title={tyreTitle(tyre)}
    titleIcon={Disc3}
    titleClass="text-teal-600 dark:text-teal-400"
  >
    {#snippet headerExtras()}
      <Badge variant={tyre.status === 'active' ? 'default' : 'secondary'}>
        {words(tyre.status)}
      </Badge>
      <Badge variant="outline" class={conditionClass(tyre.condition)}>
        {words(tyre.condition)}
      </Badge>
    {/snippet}

    {#snippet actions()}
      <TyreContextMenu {tyre} onaction={() => tyreStore.refreshTyres()} />
    {/snippet}

    <RecordDetailItem label="Position" value={positionLabel(tyre.position)} icon={Disc3} />
    <RecordDetailItem label="Manufacturer" value={tyre.manufacturer} icon={Tag} />
    <RecordDetailItem label="Model" value={tyre.model} icon={Tag} />
    <RecordDetailItem label="Size" value={tyre.size} icon={Ruler} />
    <RecordDetailItem label="DOT code" value={tyre.dotCode} icon={Hash} />
    <RecordDetailItem
      label="Manufactured date"
      value={tyre.manufacturedDate ? formatDate(tyre.manufacturedDate) : null}
      icon={Calendar}
    />
    <RecordDetailItem label="Fitted date" value={formatDate(tyre.fittedDate)} icon={Calendar} />
    <RecordDetailItem label="Fitted odometer" value={tyre.fittedOdometer} icon={CircleGauge} />
    <RecordDetailItem label="Tread depth" icon={Ruler}>
      <span>{tyre.treadDepthMm === null ? '-' : `${tyre.treadDepthMm} mm`}</span>
    </RecordDetailItem>
    <RecordDetailItem label="Pressure" icon={Gauge}>
      <span>
        {tyre.pressureValue === null
          ? '-'
          : `${tyre.pressureValue} ${tyre.pressureUnit.toUpperCase()}`}
      </span>
    </RecordDetailItem>
    <RecordDetailItem label="Cost" icon={Banknote}>
      <span>{tyre.cost === null ? '-' : formatCurrency(tyre.cost)}</span>
    </RecordDetailItem>
    <RecordDetailItem label="Condition" value={words(tyre.condition)} icon={Gauge} />

    {#if tyre.status === 'replaced'}
      <RecordDetailItem
        label="Replacement date"
        value={tyre.replacementDate ? formatDate(tyre.replacementDate) : null}
        icon={Calendar}
      />
      <RecordDetailItem
        label="Replacement odometer"
        value={tyre.replacementOdometer}
        icon={CircleGauge}
      />
      <RecordDetailItem
        label="Replacement reason"
        value={tyre.replacementReason}
        icon={FileText}
        class="md:col-span-2"
      />
    {/if}

    <RecordDetailItem label="Notes" value={tyre.notes} icon={FileText} class="md:col-span-2" />
  </FeatureRecordCard>
{/snippet}
