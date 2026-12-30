<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import Check from '@lucide/svelte/icons/check';
  import NativeSelect from '$appui/NativeSelect.svelte';
  import UsersManager from '$feature/users/UsersManager.svelte';
  import type { Config } from '$lib/domain';
  import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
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
  import * as m from '$lib/paraglide/messages';
  import { locales } from '$lib/paraglide/runtime';
  import type { ApiResponse } from '$lib/response';
  import { saveConfig } from '$services/config.service';
  import { authStore } from '$stores/auth.svelte';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { Button } from '$ui/button';
  import { Input } from '$ui/input';
  import Skeleton from '$ui/skeleton/skeleton.svelte';

  // The first account sets the app up. Everyone after that is told what they can do.
  type Step = 'password' | 'units' | 'sections' | 'vehicle' | 'people' | 'ready' | 'hello';
  let steps = $state<Step[]>([]);
  let index = $state(0);
  const step = $derived(steps[index]);

  let busy = $state(false);
  let error = $state('');
  let password = $state('');
  let repeat = $state('');
  let units = $state(regionUnits(navigator.language));
  let sections = $state(firstRunSections());
  let inspectionName = $state(regionInspectionName(navigator.language));
  let vehicle = $state(emptyVehicle());
  const options = createSettingsOptions(m, locales);
  const hasVehicle = $derived(!!vehicleStore.vehicles?.length);

  onMount(async () => {
    await authStore.checkAuthStatus();
    if (!authStore.needsWelcome) {
      goto(authStore.isLoggedIn ? '/dashboard' : '/login', { replaceState: true });
      return;
    }
    const user = authStore.user!;
    const settingUp = authStore.isAdmin && authStore.userCount === 1;
    steps = [
      ...(user.mustChangePassword ? (['password'] as const) : []),
      ...(settingUp ? (['units', 'sections', 'vehicle', 'people', 'ready'] as const) : []),
      ...(settingUp ? [] : (['hello'] as const))
    ];
    if (!user.mustChangePassword) vehicleStore.refreshVehicles();
  });

  const save = async (values: Record<string, string>) => {
    const configs: Config[] = Object.entries(values).map(([key, value]) => ({ key, value }));
    const result = await saveConfig(configs);
    return result.status === 'OK' ? null : result.error || m.phone_failed();
  };

  /** What leaving each step does; returns a problem to show, or null to move on. */
  const leave: Record<Step, () => Promise<string | null>> = {
    password: async () => {
      if (password.length < 6) return m.welcome_password_short();
      if (password !== repeat) return m.auth_password_mismatch();
      const problem = await authStore.chooseFirstPassword(password);
      if (!problem) vehicleStore.refreshVehicles();
      return problem;
    },
    units: () => save({ ...units, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    sections: () =>
      save({
        ...Object.fromEntries(sections.map((s) => [s.key, String(s.on)])),
        inspectionName: inspectionName.trim()
      }),
    vehicle: async () => {
      if (hasVehicle) return null;
      const { payload, problem } = readVehicle(vehicle);
      if (problem) return problem;
      await apiClient.post<ApiResponse>('/vehicles', payload);
      vehicleStore.refreshVehicles();
      return null;
    },
    people: async () => null,
    ready: () => authStore.finishWelcome(),
    hello: () => authStore.finishWelcome()
  };

  async function next(event?: SubmitEvent) {
    event?.preventDefault();
    if (busy || !step) return;
    busy = true;
    error = '';
    try {
      error = (await leave[step]()) ?? '';
      if (error) return;
      if (index === steps.length - 1) await goto('/dashboard', { replaceState: true });
      else index += 1;
    } catch (reason) {
      console.error(reason);
      error = m.phone_failed();
    } finally {
      busy = false;
    }
  }

  const roleText = $derived(
    authStore.isAdmin
      ? m.welcome_admin_body()
      : authStore.canWrite
        ? m.welcome_member_body()
        : m.welcome_viewer_body()
  );
</script>

{#snippet text(label: string, name: 'make' | 'model' | 'year' | 'licensePlate' | 'odometer')}
  <label class="flex flex-col gap-1.5 text-sm font-medium">
    {label}
    <Input
      {name}
      inputmode={name === 'year' || name === 'odometer' ? 'numeric' : undefined}
      aria-describedby={error ? 'step-error' : undefined}
      bind:value={vehicle[name]}
    />
  </label>
{/snippet}

{#if !step}
  <div class="w-full space-y-4">
    <Skeleton class="h-8 w-48" />
    <Skeleton class="h-24 w-full" />
    <Skeleton class="h-10 w-full" />
  </div>
{:else}
  <div class="flex w-full flex-col gap-4" id="welcome-steps">
    {#if steps.length > 1}
      <div class="space-y-2">
        <p class="text-muted-foreground text-xs tabular-nums">
          {m.setup_step_count({ current: index + 1, total: steps.length })}
        </p>
        <div class="flex gap-1" aria-hidden="true">
          {#each steps as name, i (name)}
            <span class={['h-1 flex-1 rounded-full', i <= index ? 'bg-primary' : 'bg-muted']}
            ></span>
          {/each}
        </div>
      </div>
    {/if}

    {#if step === 'people'}
      <!-- Not inside the form below: it has a form of its own. -->
      <h1 class="text-xl font-bold">{m.setup_step_people()}</h1>
      <p class="text-muted-foreground text-sm">{m.setup_step_people_body()}</p>
      <UsersManager />
    {/if}

    <form class="space-y-4" onsubmit={next}>
      {#if step === 'password'}
        <h1 class="text-xl font-bold">{m.welcome_password_title()}</h1>
        <p class="text-muted-foreground text-sm">{m.welcome_password_body()}</p>
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {m.auth_password()}
          <Input
            type="password"
            autocomplete="new-password"
            name="new"
            aria-describedby={error ? 'step-error' : undefined}
            bind:value={password}
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {m.auth_confirm_password()}
          <Input
            type="password"
            autocomplete="new-password"
            name="repeat"
            aria-describedby={error ? 'step-error' : undefined}
            bind:value={repeat}
          />
        </label>
      {:else if step === 'units'}
        <h1 class="text-xl font-bold">{m.phone_units()}</h1>
        {#each [['currency', m.phone_currency(), options.currencyOptions], ['unitOfDistance', m.phone_distance(), options.uodOptions], ['unitOfVolume', m.phone_volume(), options.uovOptions], ['dateFormat', m.phone_date_format(), DATE_FORMATS]] as const as [key, label, list] (key)}
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {label}
            <NativeSelect name={key} options={list} bind:value={units[key]} />
          </label>
        {/each}
      {:else if step === 'sections'}
        <h1 class="text-xl font-bold">{m.phone_sections()}</h1>
        {#each sections as section (section.key)}
          <label
            class="hover:border-foreground/30 flex min-h-10 cursor-pointer items-center justify-between rounded-md border px-3 text-sm transition-colors"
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
      {:else if step === 'vehicle'}
        <h1 class="text-xl font-bold">{m.phone_first_vehicle()}</h1>
        {#if hasVehicle}
          {#each vehicleStore.vehicles ?? [] as item (item.id)}
            <p class="flex items-center gap-2 font-medium">
              <Check class="text-primary size-4 shrink-0" />
              <span class="min-w-0 truncate">{item.make} {item.model}</span>
            </p>
          {/each}
        {:else}
          {@render text(m.vehicle_form_make_label(), 'make')}
          {@render text(m.vehicle_form_model_label(), 'model')}
          {@render text(m.vehicle_form_year_label(), 'year')}
          {@render text(m.vehicle_form_license_label(), 'licensePlate')}
          <label class="flex flex-col gap-1.5 text-sm font-medium">
            {m.vehicle_form_fuel_type_label()}
            <NativeSelect
              name="fuelType"
              options={fuelTypeOptions()}
              bind:value={vehicle.fuelType}
            />
          </label>
          {@render text(mileageLabel(units.unitOfDistance), 'odometer')}
        {/if}
      {:else if step === 'ready'}
        <h1 class="text-xl font-bold">{m.setup_ready_title()}</h1>
        <p class="text-muted-foreground text-sm">{m.setup_ready_body()}</p>
      {:else if step === 'hello'}
        <h1 class="text-xl font-bold">
          {m.welcome_title({ name: authStore.user?.username ?? '' })}
        </h1>
        <p class="text-muted-foreground text-sm">{roleText}</p>
        {#if hasVehicle}
          <ul class="divide-border divide-y">
            {#each vehicleStore.vehicles ?? [] as item (item.id)}
              <li class="truncate py-2 text-sm font-medium">
                {item.make}
                {item.model}
                <span class="text-muted-foreground font-normal">{item.licensePlate ?? ''}</span>
              </li>
            {/each}
          </ul>
        {:else if !vehicleStore.processing && !authStore.isAdmin}
          <p class="text-sm">{m.welcome_no_vehicles()}</p>
        {/if}
      {/if}

      {#if error}<p id="step-error" role="alert" class="text-destructive text-sm">{error}</p>{/if}

      <div class="flex gap-2">
        <!-- A chosen password cannot be gone back to. -->
        {#if index > 0 && steps[index - 1] !== 'password'}
          <Button type="button" variant="ghost" onclick={() => ((index -= 1), (error = ''))}>
            {m.phone_back()}
          </Button>
        {/if}
        {#if step === 'vehicle' && !hasVehicle}
          <Button type="button" variant="ghost" onclick={() => ((index += 1), (error = ''))}>
            {m.phone_skip()}
          </Button>
        {/if}
        <Button type="submit" class="flex-1" disabled={busy} data-testid="next">
          {index === steps.length - 1 ? m.welcome_start() : m.phone_next()}
        </Button>
      </div>
    </form>
  </div>
{/if}
