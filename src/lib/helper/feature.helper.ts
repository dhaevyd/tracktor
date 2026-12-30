import { isOptionalFeature, type OptionalFeature } from '$lib/domain/features';
import type { Configs } from '$lib/domain/config';
import * as m from '$lib/paraglide/messages';
import { configStore } from '$stores/config.svelte';
import { vehicleStore } from '$stores/vehicle.svelte';

/** Whether the selected vehicle has this tab: on for everyone, and not hidden for this vehicle. */
export function isTabOn(key: keyof Configs): boolean {
  if (configStore.configs[key] !== true) return false;
  return !isOptionalFeature(key) || !vehicleStore.selected?.hiddenFeatures?.includes(key);
}

export const optionalFeatureLabel = (feature: OptionalFeature): string =>
  ({
    featureInsurance: () => m.nav_insurance(),
    featureRoadTax: () => m.nav_road_tax(),
    featureNct: () => configStore.configs.inspectionName,
    featurePucc: () => m.nav_pollution()
  })[feature]();

/**
 * Check if a specific feature is enabled in the configuration
 * @param feature - The feature name to check (e.g., 'fuelLog', 'maintenance')
 * @returns boolean - true if the feature is enabled, false otherwise
 */
export function isFeatureEnabled(feature: string): boolean {
  const featureKey =
    `feature${feature.charAt(0).toUpperCase()}${feature.slice(1)}` as keyof Configs;
  return isTabOn(featureKey);
}

/**
 * Feature flags for easy reference
 */
export const Features = {
  FUEL_LOG: 'fuelLog',
  MAINTENANCE: 'maintenance',
  PUCC: 'pucc',
  ROAD_TAX: 'roadTax',
  NCT: 'nct',
  TYRE_HEALTH: 'tyreHealth',
  REMINDERS: 'reminders',
  INSURANCE: 'insurance',
  OVERVIEW: 'overview'
} as const;

/**
 * Get all enabled features
 * @returns Array of enabled feature names
 */
export function getEnabledFeatures(): string[] {
  const features = [];
  if (isTabOn('featureFuelLog')) features.push(Features.FUEL_LOG);
  if (isTabOn('featureMaintenance')) features.push(Features.MAINTENANCE);
  if (isTabOn('featurePucc')) features.push(Features.PUCC);
  if (isTabOn('featureRoadTax')) features.push(Features.ROAD_TAX);
  if (isTabOn('featureNct')) features.push(Features.NCT);
  if (isTabOn('featureTyreHealth')) features.push(Features.TYRE_HEALTH);
  if (isTabOn('featureReminders')) features.push(Features.REMINDERS);
  if (isTabOn('featureInsurance')) features.push(Features.INSURANCE);
  if (isTabOn('featureOverview')) features.push(Features.OVERVIEW);
  return features;
}

/**
 * Check if all specified features are enabled
 * @param features - Array of feature names to check
 * @returns boolean - true if all features are enabled
 */
export function areAllFeaturesEnabled(features: string[]): boolean {
  return features.every((feature) => isFeatureEnabled(feature));
}

/**
 * Check if any of the specified features are enabled
 * @param features - Array of feature names to check
 * @returns boolean - true if at least one feature is enabled
 */
export function isAnyFeatureEnabled(features: string[]): boolean {
  return features.some((feature) => isFeatureEnabled(feature));
}
