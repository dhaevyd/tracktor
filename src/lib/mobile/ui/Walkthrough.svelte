<script lang="ts">
  import { onMount } from 'svelte';
  import Check from '@lucide/svelte/icons/check';
  import NativeSelect from '$appui/NativeSelect.svelte';
  import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import { apiClient } from '$lib/helper/api.helper';
  import {
    DATE_FORMATS,
    emptyVehicle,
    firstRunSections,
    fuelTypeOptions,
    regionInspectionName,
    regionUnits,
    mileageLabel,
    readVehicle
  } from '$helper/first-run';
  import { createSettingsOptions } from '$helper/settings-form.helper';
  import { saveConfig } from '$services/config.service';
  import * as m from '$lib/paraglide/messages';
  import { getLocale, getTextDirection, locales, setLocale } from '$lib/paraglide/runtime';
  import { native } from '../native';
  import { askForNotifications, notificationsAllowed } from '../notifications';
  import { phoneSettings } from '../settings';
  import RestoreBox from './RestoreBox.svelte';

  let { done }: { done: () => void } = $props();

  let step = $state(0);
  let locale = $state(getLocale());
  let error = $state('');
  let busy = $state(false);
  let restoring = $state(false);

  const units = $state(regionUnits(navigator.language));
  // Read `locale` so the option labels follow a language change.
  const options = $derived.by(() => {
    void locale;
    return createSettingsOptions(m, locales);
  });

  const vehicle = $state(emptyVehicle());
  let vehicleAdded = $state(false);

  const sections = $state(firstRunSections());
  let inspectionName = $state(regionInspectionName(navigator.language));

  let notify = $state<'unasked' | 'on' | 'off'>('unasked');
  let lockAvailable = $state(false);
  let locked = $state(phoneSettings.lock);

  const LAST = 6;

  /** A replay starts from what is set now, so tapping through it changes nothing. */
  async function loadCurrent() {
    const { data } = await apiClient.get<{ data: { key: string; value: string }[] }>('/config');
    const saved = new Map(data.data.map((row) => [row.key, row.value]));
    for (const key of Object.keys(units) as (keyof typeof units)[]) {
      units[key] = saved.get(key) ?? units[key];
    }
    inspectionName = saved.get('inspectionName') ?? inspectionName;
    for (const section of sections) {
      const value = saved.get(section.key);
      if (value !== undefined) section.on = value === 'true';
    }
  }

  onMount(async () => {
    if (phoneSettings.walkthroughSeen) await loadCurrent().catch(console.error);
    if (await notificationsAllowed()) notify = 'on';
    lockAvailable = (await native.lockAvailable()).available;
  });

  const config = (values: Record<string, string>) =>
    saveConfig(Object.entries(values).map(([key, value]) => ({ key, value })));

  async function saveUnits() {
    const result = await config({
      ...units,
      locale,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    });
    return result.status === 'OK';
  }

  async function addVehicle() {
    const { payload, problem } = readVehicle(vehicle);
    if (problem) {
      error = problem;
      return false;
    }
    await apiClient.post('/vehicles', payload);
    vehicleAdded = true;
    return true;
  }

  async function next() {
    if (busy) return;
    busy = true;
    error = '';
    try {
      if (step === 1 && !(await saveUnits())) error = m.phone_failed();
      if (step === 2 && !vehicleAdded && !(await addVehicle())) return;
      if (step === 3) {
        await config({
          ...Object.fromEntries(sections.map((s) => [s.key, String(s.on)])),
          inspectionName: inspectionName.trim()
        });
      }
      if (error) return;
      if (step === LAST) done();
      else step += 1;
    } catch (reason) {
      console.error(reason);
      error = m.phone_failed();
    } finally {
      busy = false;
    }
  }
</script>

{#key locale}
  <div class="mx-auto flex min-h-full w-full max-w-sm flex-col gap-4">
    <div class="space-y-2">
      <p class="text-muted-foreground text-xs tabular-nums">
        {m.setup_step_count({ current: step + 1, total: LAST + 1 })}
      </p>
      <div class="flex gap-1" aria-hidden="true">
        {#each { length: LAST + 1 }, i (i)}
          <span class={['h-1 flex-1 rounded-full', i <= step ? 'bg-primary' : 'bg-muted']}></span>
        {/each}
      </div>
    </div>

    <div class="flex-1 space-y-4 pt-4">
      {#if step === 0}
        <img src="/logo.svg" alt="" class="h-20 w-20" />
        <h1 class="text-2xl font-bold">{m.phone_welcome()}</h1>
        <p class="text-muted-foreground">{m.phone_welcome_body()}</p>
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {m.phone_language()}
          <NativeSelect
            class="h-11"
            options={options.localeOptions}
            value={locale}
            onchange={(event) => {
              const chosen = event.currentTarget.value as typeof locale;
              setLocale(chosen, { reload: false });
              locale = chosen;
              document.documentElement.lang = chosen;
              document.documentElement.dir = getTextDirection(chosen);
            }}
          />
        </label>
      {:else if step === 1}
        <h1 class="text-2xl font-bold">{m.phone_units()}</h1>
        {#each [['currency', m.phone_currency(), options.currencyOptions], ['unitOfDistance', m.phone_distance(), options.uodOptions], ['unitOfVolume', m.phone_volume(), options.uovOptions], ['dateFormat', m.phone_date_format(), DATE_FORMATS]] as const as [key, label, list] (key)}
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {label}
            <NativeSelect class="h-11" name={key} options={list} bind:value={units[key]} />
          </label>
        {/each}
      {:else if step === 2}
        <h1 class="text-2xl font-bold">{m.phone_first_vehicle()}</h1>
        {#if restoring}
          <!-- The backup brings its own settings: carry on with what belongs to this phone. -->
          <RestoreBox kind="restore" done={() => ((restoring = false), (step = 4))} />
        {:else if !vehicleAdded}
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_make_label()}
            <Input
              class="h-11"
              name="make"
              aria-describedby={error ? 'step-error' : undefined}
              bind:value={vehicle.make}
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_model_label()}
            <Input
              class="h-11"
              name="model"
              aria-describedby={error ? 'step-error' : undefined}
              bind:value={vehicle.model}
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_year_label()}
            <Input
              class="h-11"
              name="year"
              aria-describedby={error ? 'step-error' : undefined}
              inputmode="numeric"
              bind:value={vehicle.year}
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_license_label()}
            <Input class="h-11 uppercase" name="plate" bind:value={vehicle.licensePlate} />
          </label>
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_fuel_type_label()}
            <NativeSelect
              class="h-11"
              name="fuelType"
              options={fuelTypeOptions()}
              bind:value={vehicle.fuelType}
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {mileageLabel(units.unitOfDistance)}
            <Input
              class="h-11"
              name="odometer"
              aria-describedby={error ? 'step-error' : undefined}
              inputmode="numeric"
              bind:value={vehicle.odometer}
            />
          </label>
        {:else}
          <p class="flex items-center gap-2 font-medium">
            <Check class="text-primary size-4 shrink-0" />
            <span class="min-w-0 truncate">{vehicle.make} {vehicle.model}</span>
          </p>
        {/if}
        {#if !vehicleAdded}
          <Button variant="link" class="px-0" onclick={() => (restoring = !restoring)}>
            {restoring ? m.phone_back() : m.phone_restore_instead()}
          </Button>
        {/if}
      {:else if step === 3}
        <h1 class="text-2xl font-bold">{m.phone_sections()}</h1>
        {#each sections as section (section.key)}
          <label
            class="flex min-h-11 cursor-pointer items-center justify-between rounded-md border px-3"
          >
            <span>{section.label()}</span>
            <input
              type="checkbox"
              class="accent-primary focus-visible:ring-ring/50 size-5 cursor-pointer rounded-sm focus-visible:ring-[3px]"
              bind:checked={section.on}
            />
          </label>
        {/each}
        {#if sections.find((section) => section.key === 'featureNct')?.on}
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.inspection_name_label()}
            <Input
              class="h-11"
              name="inspectionName"
              maxlength={20}
              placeholder={DEFAULT_INSPECTION_NAME}
              aria-describedby="inspection-name-hint"
              bind:value={inspectionName}
            />
          </label>
          <p id="inspection-name-hint" class="text-muted-foreground text-xs">
            {m.inspection_name_hint()}
          </p>
        {/if}
      {:else if step === 4}
        <h1 class="text-2xl font-bold">{m.phone_notify_title()}</h1>
        <p class="text-muted-foreground">{m.phone_notify_body()}</p>
        {#if notify === 'unasked'}
          <Button
            class="h-11 w-full"
            onclick={async () => (notify = (await askForNotifications()) ? 'on' : 'off')}
          >
            {m.phone_allow()}
          </Button>
        {:else}
          <p class="font-medium">
            {notify === 'on' ? m.phone_notify_on() : m.phone_notify_off()}
          </p>
        {/if}
      {:else if step === 5}
        <h1 class="text-2xl font-bold">{m.phone_lock_title()}</h1>
        <p class="text-muted-foreground">{m.phone_lock_body()}</p>
        {#if lockAvailable}
          <label
            class="flex min-h-11 cursor-pointer items-center justify-between rounded-md border px-3"
          >
            <span>{m.phone_use_lock()}</span>
            <input
              type="checkbox"
              class="accent-primary focus-visible:ring-ring/50 size-5 cursor-pointer rounded-sm focus-visible:ring-[3px]"
              checked={locked}
              onchange={async (event) => {
                const box = event.currentTarget;
                // Turning it on asks once, so nobody locks themselves out.
                locked = box.checked && (await native.unlock({ title: m.app_name() })).ok;
                box.checked = locked;
                phoneSettings.lock = locked;
                await native.setSecure({ on: locked });
              }}
            />
          </label>
        {:else}
          <p class="font-medium">{m.phone_lock_unavailable()}</p>
        {/if}
      {:else}
        <h1 class="text-2xl font-bold">{m.phone_ready_title()}</h1>
        <p class="text-muted-foreground">{m.phone_ready_body()}</p>
      {/if}
      {#if error}<p id="step-error" role="alert" class="text-destructive text-sm">{error}</p>{/if}
    </div>

    <div class="flex gap-2">
      {#if step > 0}
        <Button variant="ghost" class="h-12" onclick={() => ((step -= 1), (error = ''))}>
          {m.phone_back()}
        </Button>
      {/if}
      {#if step === 2 && !vehicleAdded}
        <Button variant="ghost" class="h-12" onclick={() => ((step += 1), (error = ''))}>
          {m.phone_skip()}
        </Button>
      {/if}
      <Button class="h-12 flex-1" disabled={busy} data-testid="next" onclick={next}>
        {step === LAST ? m.phone_finish() : m.phone_next()}
      </Button>
    </div>
  </div>
{/key}
