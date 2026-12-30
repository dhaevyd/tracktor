/** The tabs that can be switched off, for every vehicle or for one. All others are always there. */
export const OPTIONAL_FEATURES = [
  'featureInsurance',
  'featureRoadTax',
  'featureNct',
  'featurePucc'
] as const;

export type OptionalFeature = (typeof OPTIONAL_FEATURES)[number];

export const isOptionalFeature = (key: unknown): key is OptionalFeature =>
  (OPTIONAL_FEATURES as readonly unknown[]).includes(key);
