<script lang="ts">
  import { OPTIONAL_FEATURES, type OptionalFeature } from '$lib/domain/features';
  import { optionalFeatureLabel } from '$lib/helper/feature.helper';
  import type { Vehicle } from '$lib/domain';
  import * as m from '$lib/paraglide/messages';

  interface Props {
    vehicles: Vehicle[];
    /** What each vehicle hides, by vehicle id. */
    hidden: Record<string, OptionalFeature[]>;
    /** Whether a tab is switched on at all. */
    isOn: (feature: OptionalFeature) => boolean;
  }

  let { vehicles, hidden = $bindable(), isOn }: Props = $props();

  const offered = $derived(OPTIONAL_FEATURES.filter(isOn));

  function toggle(id: string, feature: OptionalFeature, show: boolean) {
    const others = (hidden[id] ?? []).filter((item) => item !== feature);
    hidden = { ...hidden, [id]: show ? others : [...others, feature] };
  }
</script>

{#if offered.length === 0}
  <p class="text-muted-foreground text-sm">{m.settings_vehicle_features_none()}</p>
{:else}
  <div class="divide-border divide-y">
    {#each vehicles as vehicle (vehicle.id)}
      <div
        role="group"
        aria-labelledby="features-{vehicle.id}"
        class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3"
      >
        <p id="features-{vehicle.id}" class="min-w-0 truncate text-sm font-medium">
          {vehicle.make}
          {vehicle.model}
          <span class="text-muted-foreground font-normal">{vehicle.licensePlate ?? ''}</span>
        </p>
        <div class="flex flex-wrap gap-x-5 gap-y-2">
          {#each offered as feature (feature)}
            <label class="flex cursor-pointer items-center gap-2 py-1 text-sm">
              <input
                type="checkbox"
                class="accent-primary focus-visible:ring-ring/50 size-4 cursor-pointer rounded-sm focus-visible:ring-[3px]"
                name={`${vehicle.id}-${feature}`}
                checked={!hidden[vehicle.id!]?.includes(feature)}
                onchange={(event) => toggle(vehicle.id!, feature, event.currentTarget.checked)}
              />
              {optionalFeatureLabel(feature)}
            </label>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}
