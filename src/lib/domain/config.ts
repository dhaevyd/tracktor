export interface Config {
  key: string;
  value?: string;
  description?: string;
}

/** Keys stored as boolean ('true'/'false' strings in DB). */
export const BOOLEAN_CONFIG_KEYS = new Set([
  'featureFuelLog',
  'featureMaintenance',
  'featurePucc',
  'featureRoadTax',
  'featureNct',
  'featureTyreHealth',
  'featureReminders',
  'featureInsurance',
  'featureOverview',
  'notificationProcessingEnabled'
]);

/** The Irish test this was built for; anyone else can use their own name for it. */
export const DEFAULT_INSPECTION_NAME = 'NCT';

export interface Configs {
  dateFormat: string;
  currency: string;
  unitOfDistance: string;
  unitOfVolume: string;
  unitOfLpg: string;
  unitOfCng: string;
  mileageUnitFormat: string;
  locale: string;
  timezone: string;
  customCss?: string;
  featureFuelLog?: boolean;
  featureMaintenance?: boolean;
  featurePucc?: boolean;
  featureRoadTax?: boolean;
  featureNct?: boolean;
  featureTyreHealth?: boolean;
  featureReminders?: boolean;
  featureInsurance?: boolean;
  featureOverview?: boolean;
  notificationProcessingEnabled?: boolean;
  notificationProcessingSchedule?: string;
  /** What the periodic vehicle inspection is called here: NCT, MOT, TÜV… */
  inspectionName: string;
  colorReminder?: string;
  colorAlert?: string;
  colorInformation?: string;
}
