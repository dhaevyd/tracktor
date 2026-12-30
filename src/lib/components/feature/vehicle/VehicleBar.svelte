<script lang="ts">
  import { page } from '$app/state';
  import { authStore } from '$stores/auth.svelte';
  import * as DropdownMenu from '$ui/dropdown-menu';
  import Button from '$ui/button/button.svelte';
  import VehicleDetailsModal from './VehicleDetailsModal.svelte';
  import VehicleForm from './VehicleForm.svelte';
  import FuelLogForm from '../fuel/FuelLogForm.svelte';
  import MaintenanceForm from '../maintenance/MaintenanceForm.svelte';
  import InsuranceForm from '../insurance/InsuranceForm.svelte';
  import TyreForm from '../tyre/TyreForm.svelte';
  import ReminderForm from '../reminder/ReminderForm.svelte';
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
  import Plus from '@lucide/svelte/icons/plus';
  import Info from '@lucide/svelte/icons/info';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Check from '@lucide/svelte/icons/check';
  import CirclePlus from '@lucide/svelte/icons/circle-plus';
  import { withBase } from '$lib/utils';
  import { formatDistance } from '$lib/helper/format.helper';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { sheetStore } from '$stores/sheet.svelte';
  import { isTabOn } from '$lib/helper/feature.helper';
  import { configStore } from '$stores/config.svelte';
  import * as m from '$lib/paraglide/messages';
  import Skeleton from '$ui/skeleton/skeleton.svelte';
  import ResourceState from '$appui/ResourceState.svelte';

  let detailsOpen = $state(false);
  // The other pages have their own Add New, and a floating button would cover their records.
  const floatingLog = $derived(page.url.pathname.includes('/dashboard/overview'));
  const vehicle = $derived(vehicleStore.vehicles?.find((v) => v.id === vehicleStore.selectedId));
  const image = (name: string | null) =>
    name ? withBase(`/api/files/${name}?w=160&format=webp`) : '/default-vehicle.webp';

  const actions = $derived.by(() => {
    const cfg = configStore.configs;
    return [
      {
        on: cfg.featureFuelLog,
        label: m.vehicle_action_add_fuel_log(),
        form: FuelLogForm
      },
      {
        on: cfg.featureMaintenance,
        label: m.vehicle_action_add_maintenance_log(),
        form: MaintenanceForm
      },
      {
        on: isTabOn('featureInsurance'),
        label: m.vehicle_action_add_insurance(),
        form: InsuranceForm
      },
      { on: cfg.featureTyreHealth, label: m.dashboard_add_tyre(), form: TyreForm },
      {
        on: cfg.featureReminders,
        label: m.vehicle_action_add_reminder(),
        form: ReminderForm
      }
    ].filter((action) => action.on);
  });
</script>

{#if vehicleStore.processing}
  <Skeleton class="h-16 w-72 rounded-xl" />
{:else if vehicleStore.error}
  <ResourceState state="error" message={vehicleStore.error} />
{:else if vehicleStore.vehicles && vehicleStore.vehicles.length === 0}
  <ResourceState state="empty" message={m.vehicle_list_empty()} />
{:else if vehicle}
  <div class="flex flex-wrap items-center justify-between gap-3 max-sm:flex-nowrap max-sm:gap-2">
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={m.dashboard_vehicles()}
        class="bg-card border-border/70 hover:border-foreground/25 flex cursor-pointer items-center gap-3 rounded-xl border py-2 pr-3 pl-2 text-start transition-colors max-[380px]:ps-3 max-sm:min-w-0 max-sm:flex-1 max-sm:self-stretch"
      >
        <img
          src={image(vehicle.image)}
          alt=""
          class="h-12 w-[4.5rem] shrink-0 rounded-lg object-cover max-[380px]:hidden"
        />
        <span class="min-w-0">
          <span class="text-foreground block truncate text-base leading-tight font-semibold">
            {vehicle.make}
            {vehicle.model}
          </span>
          <span
            class="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs whitespace-nowrap"
          >
            {#if vehicle.licensePlate}<span
                class="plate-chars mono bg-muted rounded px-1.5 py-0.5 font-semibold"
              >
                {vehicle.licensePlate}
              </span>{/if}
            <span class="max-sm:hidden">{vehicle.year}</span>
            {#if vehicle.odometer}<span class="mono">{formatDistance(vehicle.odometer)}</span>{/if}
          </span>
        </span>
        <ChevronsUpDown class="text-muted-foreground ms-auto size-4 shrink-0 sm:ms-3" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" class="w-72">
        {#each vehicleStore.vehicles ?? [] as item (item.id)}
          <DropdownMenu.Item
            class="cursor-pointer gap-3"
            onclick={() => (vehicleStore.selectedId = item.id ?? undefined)}
          >
            <img src={image(item.image)} alt="" class="h-8 w-12 rounded object-cover" />
            <span class="flex-1">{item.make} {item.model}</span>
            {#if item.id === vehicle.id}<Check class="size-4" />{/if}
          </DropdownMenu.Item>
        {/each}
        {#if authStore.canWrite}
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            class="cursor-pointer"
            onclick={() => sheetStore.openSheet(VehicleForm, m.app_add_vehicle())}
          >
            <CirclePlus class="size-4" />{m.app_add_vehicle()}
          </DropdownMenu.Item>
        {/if}
      </DropdownMenu.Content>
    </DropdownMenu.Root>

    <div class="flex items-center gap-2 max-sm:flex-col">
      <Button
        variant="outline"
        size="sm"
        class="cursor-pointer rounded-lg"
        aria-label={m.dashboard_details()}
        onclick={() => (detailsOpen = true)}
      >
        <Info class="size-4" /><span class="hidden sm:inline">{m.dashboard_details()}</span>
      </Button>
      {#if authStore.canChange(vehicle)}
        <Button
          variant="outline"
          size="sm"
          class="cursor-pointer rounded-lg"
          aria-label={m.dashboard_edit()}
          onclick={() =>
            sheetStore.openSheet(VehicleForm, m.vehicle_action_update_vehicle(), '', vehicle)}
        >
          <Pencil class="size-4" /><span class="hidden sm:inline">{m.dashboard_edit()}</span>
        </Button>
      {/if}
      {#if authStore.canWrite}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            class={[
              'bg-primary text-primary-foreground inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold',
              floatingLog
                ? 'max-sm:fixed max-sm:end-4 max-sm:bottom-[calc(1rem+env(safe-area-inset-bottom))] max-sm:z-30 max-sm:h-12 max-sm:rounded-full max-sm:px-5 max-sm:text-base max-sm:shadow-lg'
                : 'max-sm:hidden'
            ]}
          >
            <Plus class="size-4" />{m.dashboard_log()}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end" class="w-52">
            {#each actions as action (action.label)}
              <DropdownMenu.Item
                class="cursor-pointer"
                onclick={() => sheetStore.openSheet(action.form, action.label, '')}
              >
                {action.label}
              </DropdownMenu.Item>
            {/each}
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      {/if}
    </div>
  </div>
  <VehicleDetailsModal bind:open={detailsOpen} {vehicle} />
{/if}
