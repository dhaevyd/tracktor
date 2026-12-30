<script lang="ts">
  import SettingsSection from '$lib/components/feature/settings/SettingsSection.svelte';
  import { configStore } from '$stores/config.svelte';
  import { themeStore } from '$lib/stores/theme.svelte';
  import LeftArrow from '@lucide/svelte/icons/move-left';
  import SubmitButton from '$appui/SubmitButton.svelte';
  import { toast } from 'svelte-sonner';
  import { superForm, defaults } from 'sveltekit-superforms';
  import { zod4 } from 'sveltekit-superforms/adapters';
  import { getTimezoneOptions, isValidFormat, isValidTimezone } from '$lib/helper/format.helper';
  import * as m from '$lib/paraglide/messages';
  import VehicleFeatures from '$feature/settings/VehicleFeatures.svelte';
  import type { OptionalFeature } from '$lib/domain/features';
  import { saveHiddenFeatures } from '$lib/services/vehicle.service';
  import { saveConfig } from '$lib/services/config.service';
  import { rawConfigToFormData, formDataToConfigs } from '$helper/config.helper';
  import { createSettingsConfigSchema, createSettingsOptions } from '$helper/settings-form.helper';
  import type { SettingsFormShape } from '$lib/types/settings';
  import { vehicleStore } from '$stores/vehicle.svelte';
  import { locales, getLocale, setLocale } from '$lib/paraglide/runtime.js';
  import Settings from '@lucide/svelte/icons/settings';
  import Gauge from '@lucide/svelte/icons/gauge';
  import ToggleLeft from '@lucide/svelte/icons/toggle-left';
  import UserCog from '@lucide/svelte/icons/user-cog';
  import Users from '@lucide/svelte/icons/users';
  import ProfileForm from '$feature/auth/profile-form.svelte';
  import UsersManager from '$feature/users/UsersManager.svelte';
  import { env } from '$lib/config/env';
  import { page } from '$app/state';
  import Skeleton from '$ui/skeleton/skeleton.svelte';
  import Bell from '@lucide/svelte/icons/bell';
  import NotificationProvidersSettings from '$feature/settings/NotificationProvidersSettings.svelte';
  import SettingsFeaturesTab from '$feature/settings/SettingsFeaturesTab.svelte';
  import SettingsPersonalizationTab from '$feature/settings/SettingsPersonalizationTab.svelte';
  import SettingsUnitsTab from '$feature/settings/SettingsUnitsTab.svelte';
  import * as Form from '$ui/form/index.js';
  import Button from '$lib/components/ui/button/button.svelte';
  import { goto } from '$app/navigation';
  import { onMount, untrack } from 'svelte';
  import { authStore } from '$stores/auth.svelte';
  import SettingFormSection from '$lib/components/feature/settings/SettingFormSection.svelte';

  onMount(async () => {
    await authStore.checkAuthStatus();
    if (authStore.needsWelcome || sidebarItems.length === 0)
      goto('/dashboard', { replaceState: true });
  });

  let hiddenFeatures = $state<Record<string, OptionalFeature[]>>({});

  $effect(() => {
    if (!vehicleStore.vehicles && !untrack(() => vehicleStore.processing)) {
      vehicleStore.refreshVehicles();
    }
  });
  $effect(() => {
    hiddenFeatures = Object.fromEntries(
      (vehicleStore.vehicles ?? []).map((vehicle) => [vehicle.id!, vehicle.hiddenFeatures ?? []])
    );
  });

  /** Saves the vehicles whose tabs were changed; returns the first problem, if any. */
  async function saveVehicleFeatures() {
    for (const vehicle of vehicleStore.vehicles ?? []) {
      const hidden = hiddenFeatures[vehicle.id!] ?? [];
      const before = vehicle.hiddenFeatures ?? [];
      if (hidden.length === before.length && hidden.every((item) => before.includes(item)))
        continue;
      const result = await saveHiddenFeatures(vehicle.id!, hidden);
      if (result.status !== 'OK') return result.error;
    }
  }

  let processing = $state(false);
  let notificationProcessingEnabled = $state(true);

  const configSchema = createSettingsConfigSchema(isValidFormat, isValidTimezone, {
    includeNotificationProcessingSchedule: true
  });

  const form = superForm(defaults(zod4(configSchema)), {
    validators: zod4(configSchema),
    SPA: true,
    resetForm: false,
    onUpdated: async ({ form: f }) => {
      if (f.valid) {
        // Handle theme change
        if (f.data.theme) {
          themeStore.setTheme(f.data.theme as any);
        }

        const updatedConfig = formDataToConfigs(f.data as SettingsFormShape, configStore.rawConfig);

        // Persist configuration before applying a locale change
        await saveConfig(updatedConfig);
        const problem = await saveVehicleFeatures();
        if (problem) {
          toast.error(problem);
          return;
        }

        try {
          await fetch('/api/cron/reload', { method: 'POST' });
        } catch {
          /* noop */
        }

        // If locale changed, update Paraglide (triggers reload by default)
        if (f.data.locale && f.data.locale !== getLocale()) {
          try {
            await setLocale(f.data.locale as any);
          } catch {
            /* noop */
          }
        }

        toast.success(m.settings_updated_success());
        configStore.refreshConfigs();
        vehicleStore.refreshVehicles();
      }
    }
  });
  const { form: formData, enhance, errors } = form;

  const notificationProcessingSchedule = $derived.by(() => {
    const value = ($formData as Record<string, unknown>).notificationProcessingSchedule;
    return typeof value === 'string' ? value : '0 9 * * *';
  });

  const updateNotificationProcessingSchedule = (value: string) => {
    formData.update(
      (current) =>
        ({
          ...current,
          notificationProcessingSchedule: value
        }) as SettingsFormShape
    );
  };

  const hasErrors = $derived.by(() =>
    Object.values($errors).some((errorArray) => Array.isArray(errorArray) && errorArray.length > 0)
  );

  const errorEntries = $derived.by(() =>
    Object.entries($errors).filter(
      (entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].length > 0
    )
  );

  const {
    themeOptions,
    currencyOptions,
    uodOptions,
    uovOptions,
    gasUnitOptions,
    mileageUnitFormatOptions,
    localeOptions
  } = createSettingsOptions(m, locales);

  const appSections = [
    {
      id: 'personalization',
      label: m.settings_tab_personalization(),
      icon: Settings
    },
    {
      id: 'units',
      label: m.settings_tab_units(),
      icon: Gauge
    },
    {
      id: 'features',
      label: m.settings_tab_features(),
      icon: ToggleLeft
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: Bell
    },
    {
      id: 'users',
      label: m.users_title(),
      icon: Users
    }
    // The phone has its own notifications; there is no server to send from.
  ].filter((item) => !__GLOVEBOX_MOBILE__ || item.id !== 'notifications');
  const profileSection = { id: 'profile', label: m.profile_sheet_title(), icon: UserCog };

  // The server refuses the changes anyway; this spares others forms that cannot save.
  const sidebarItems = $derived([
    ...(authStore.isAdmin
      ? appSections.filter((item) => item.id !== 'users' || !authStore.isAuthDisabled)
      : []),
    ...(authStore.user && !authStore.isAuthDisabled && !env.DEMO_MODE ? [profileSection] : [])
  ]);
  const requested = $derived(page.url.searchParams.get('section'));
  const activeSection = $derived(
    (sidebarItems.find((item) => item.id === requested) ?? sidebarItems[0])?.id
  );

  /** On a phone the sections are one scrolling row: keep the open one in view. */
  let sidebar = $state<HTMLElement>();
  $effect(() => {
    if (activeSection)
      sidebar
        ?.querySelector('[aria-current]')
        ?.scrollIntoView({ block: 'nearest', inline: 'center' });
  });

  // Load configs on mount
  $effect(() => {
    configStore.refreshConfigs();
  });

  // Populate form when configs are loaded
  $effect(() => {
    if (configStore.rawConfig.length > 0) {
      const configData = rawConfigToFormData(
        configStore.rawConfig,
        configStore.configs
      ) as SettingsFormShape;
      // Add current theme to form data (theme is client-side only)
      configData.theme = themeStore.theme;
      notificationProcessingEnabled = configData.notificationProcessingEnabled !== false;
      formData.set(configData);
    }
  });

  $effect(() => {
    formData.update((current) => {
      if (current.notificationProcessingEnabled === notificationProcessingEnabled) {
        return current;
      }

      return {
        ...current,
        notificationProcessingEnabled
      };
    });
  });
</script>

<div id="settings-page" class="flex h-full w-full flex-col pb-8">
  <div id="dashboard-header" class="mb-4 flex w-full items-center justify-start gap-3">
    <Button
      variant="outline"
      size="icon"
      onclick={() => {
        goto('/dashboard');
      }}
      class="cursor-pointer rounded-xl shadow-2xs"
    >
      <LeftArrow />
    </Button>
    <div>
      <h1
        id="dashboard-title"
        class="text-foreground text-2xl font-bold tracking-tight lg:text-3xl"
      >
        {m.settings_title()}
      </h1>
    </div>
  </div>

  <!-- Settings Layout with Sidebar -->
  <div
    class="cockpit-panel border-border/70 my-2 flex min-h-0 flex-1 flex-col gap-6 rounded-2xl border p-4 shadow-sm sm:flex-row sm:p-6"
  >
    <!-- Sidebar Navigation -->
    <aside
      class="border-border/60 w-full border-b pb-3 sm:w-52 sm:border-r sm:border-b-0 sm:pe-4 sm:pb-0 md:w-56 lg:shrink-0"
    >
      <nav
        bind:this={sidebar}
        aria-label={m.settings_title()}
        class="flex flex-row gap-1.5 overflow-x-auto sm:flex-col sm:gap-1"
      >
        {#each sidebarItems as item (item.id)}
          {@const Icon = item.icon}
          <button
            type="button"
            aria-current={activeSection === item.id ? 'page' : undefined}
            onclick={() => goto(`?section=${item.id}`, { replace: true, reset: false })}
            class={`focus-visible:ring-ring flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-inset sm:w-full ${
              activeSection === item.id
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground'
            }`}
          >
            <Icon class="h-4 w-4 shrink-0" />
            <span class="whitespace-nowrap">{item.label}</span>
          </button>
        {/each}
      </nav>
    </aside>

    <!-- Main Content Area -->
    <div id="settings-content" class="min-w-0 flex-1">
      <!-- Users and Profile save by themselves, so they stay outside the settings form. -->
      {#if !activeSection}
        <div class="space-y-4">
          <Skeleton class="h-8 w-48" />
          <Skeleton class="h-32 w-full" />
        </div>
      {:else if activeSection === 'users'}
        <SettingsSection title={m.users_title()} description={m.users_sheet_desc()}>
          <div class="max-w-xl"><UsersManager /></div>
        </SettingsSection>
      {:else if activeSection === 'profile'}
        <SettingsSection title={m.profile_sheet_title()} description={m.profile_sheet_desc()}>
          <div class="max-w-md"><ProfileForm /></div>
        </SettingsSection>
      {:else}
        <form id="settings-form" use:enhance onsubmit={(e) => e.preventDefault()}>
          <!-- Personalization Section -->
          {#if activeSection === 'personalization'}
            <SettingsSection
              title={m.settings_tab_personalization()}
              description="Customize your experience with themes, languages, and formats."
            >
              <fieldset class="space-y-6" disabled={processing}>
                <SettingFormSection
                  title="General"
                  subtitle="Customize appearance, localization, and display formats"
                >
                  <SettingsPersonalizationTab
                    {form}
                    {formData}
                    {processing}
                    {themeOptions}
                    {localeOptions}
                    {currencyOptions}
                    {getTimezoneOptions}
                    {isValidFormat}
                    messages={m}
                  />
                </SettingFormSection>
              </fieldset>
            </SettingsSection>
          {/if}

          <!-- Units Section -->
          {#if activeSection === 'units'}
            <SettingsSection
              title={m.settings_tab_units()}
              description="Configure measurement units for distance, volume, and fuel types."
            >
              <fieldset class="space-y-6" disabled={processing}>
                <SettingFormSection
                  title="Units"
                  subtitle="Choose preferred units for distance, mileage, and fuel types"
                >
                  <SettingsUnitsTab
                    {form}
                    {formData}
                    {processing}
                    {uodOptions}
                    {uovOptions}
                    {gasUnitOptions}
                    {mileageUnitFormatOptions}
                    messages={m}
                  />
                </SettingFormSection>
              </fieldset>
            </SettingsSection>
          {/if}

          <!-- Features Section -->
          {#if activeSection === 'features'}
            <SettingsSection
              title={m.settings_tab_features()}
              description={m.settings_features_intro()}
            >
              <fieldset class="space-y-6" disabled={processing}>
                <SettingFormSection
                  title={m.settings_features_all()}
                  subtitle={m.settings_features_all_hint()}
                >
                  <SettingsFeaturesTab {form} {formData} {processing} messages={m} />
                </SettingFormSection>
                {#if vehicleStore.vehicles?.length}
                  <SettingFormSection
                    title={m.settings_vehicle_features()}
                    subtitle={m.settings_vehicle_features_hint()}
                  >
                    <VehicleFeatures
                      vehicles={vehicleStore.vehicles}
                      bind:hidden={hiddenFeatures}
                      isOn={(feature) => ($formData as Record<string, unknown>)[feature] !== false}
                    />
                  </SettingFormSection>
                {/if}
              </fieldset>
            </SettingsSection>
          {/if}

          <!-- Notifications Section -->
          {#if activeSection === 'notifications'}
            <SettingsSection
              title="Notifications"
              description="Configure provider subscriptions and the daily processing time for scheduled delivery."
            >
              <fieldset class="space-y-6" disabled={processing}>
                <NotificationProvidersSettings
                  bind:notificationProcessingEnabled
                  processingSchedule={notificationProcessingSchedule}
                  onProcessingScheduleChange={updateNotificationProcessingSchedule}
                  disabled={processing}
                />

                <SettingFormSection
                  title="Severity Colors"
                  subtitle="Color codes used in Discord notifications for each channel type"
                >
                  <div class="grid gap-4 lg:grid-cols-3">
                    <Form.Field {form} name="colorReminder" class="w-full">
                      <Form.Control>
                        {#snippet children({ props })}
                          <div class="flex flex-col gap-1.5">
                            <span class="text-sm font-medium">Reminder</span>
                            <input
                              {...props}
                              type="color"
                              bind:value={$formData.colorReminder}
                              class="h-9 w-full cursor-pointer rounded-md border px-1 py-0.5"
                            />
                          </div>
                        {/snippet}
                      </Form.Control>
                    </Form.Field>

                    <Form.Field {form} name="colorAlert" class="w-full">
                      <Form.Control>
                        {#snippet children({ props })}
                          <div class="flex flex-col gap-1.5">
                            <span class="text-sm font-medium">Alert</span>
                            <input
                              {...props}
                              type="color"
                              bind:value={$formData.colorAlert}
                              class="h-9 w-full cursor-pointer rounded-md border px-1 py-0.5"
                            />
                          </div>
                        {/snippet}
                      </Form.Control>
                    </Form.Field>

                    <Form.Field {form} name="colorInformation" class="w-full">
                      <Form.Control>
                        {#snippet children({ props })}
                          <div class="flex flex-col gap-1.5">
                            <span class="text-sm font-medium">Information</span>
                            <input
                              {...props}
                              type="color"
                              bind:value={$formData.colorInformation}
                              class="h-9 w-full cursor-pointer rounded-md border px-1 py-0.5"
                            />
                          </div>
                        {/snippet}
                      </Form.Control>
                    </Form.Field>
                  </div>
                </SettingFormSection>

                <div class="flex justify-end">
                  <SubmitButton {processing} class="w-full sm:w-auto">
                    {m.settings_update_button()}
                  </SubmitButton>
                </div>
              </fieldset>
            </SettingsSection>
          {/if}

          <!-- Submit Button (always visible at bottom) -->
          <div class="mt-6 flex flex-col gap-4 pt-6">
            <!-- Error Summary -->
            {#if hasErrors}
              <div class="bg-destructive/10 border-destructive/50 rounded-lg border p-4">
                <h3 class="text-destructive mb-2 text-sm font-semibold">
                  Please fix the following errors:
                </h3>
                <ul class="text-destructive list-inside list-disc space-y-1 text-sm">
                  {#each errorEntries as [field, errorArray]}
                    <li>
                      <span class="font-medium capitalize">
                        {field.replace(/([A-Z])/g, ' $1').trim()}:
                      </span>
                      {errorArray.join(', ')}
                    </li>
                  {/each}
                </ul>
              </div>
            {/if}

            {#if activeSection !== 'notifications'}
              <div class="flex justify-end">
                <SubmitButton {processing} class="w-full sm:w-auto">
                  {m.settings_update_button()}
                </SubmitButton>
              </div>
            {/if}
          </div>
        </form>
      {/if}
    </div>
  </div>
</div>
