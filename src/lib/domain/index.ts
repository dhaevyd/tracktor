export type DataPoint = {
  x: Date | string;
  y: number | null;
};

export type Response<DataType> = {
  status: 'OK' | 'ERROR';
  data?: DataType;
  error?: string;
};

export enum Status {
  LOADING,
  DONE,
  ERROR
}

// Re-export types from other modules
export type { FuelLog, FuelSchema } from './fuel';
export type { Vehicle, VehicleSchema, WheelLayout } from './vehicle';
export type { RoadTax, RoadTaxSchema } from './road-tax';
export type { Nct, NctSchema } from './nct';
export type { Tyre, TyrePosition, TyreSchema } from './tyre';
export type { Insurance, InsuranceSchema } from './insurance';
export type { PollutionCertificate, PollutionCertificateSchema } from './pucc';
export type { MaintenanceLog, MaintenanceSchema } from './maintenance';
export type { Config } from './config';
export type { Reminder, ReminderSchema } from './reminder';
export type { Notification, NotificationSchema } from './notification';

// Re-export constants
export { WHEEL_LAYOUTS, vehicleSchema } from './vehicle';
export { roadTaxSchema } from './road-tax';
export { NCT_RESULTS, nctSchema } from './nct';
export {
  CAR_TYRE_POSITIONS,
  SPARE_TYRE_POSITION,
  MOTORCYCLE_TYRE_POSITIONS,
  TYRE_CONDITIONS,
  TYRE_POSITIONS,
  TYRE_PRESSURE_UNITS,
  TYRE_STATUSES,
  getTyrePositions,
  isTyrePositionForLayout,
  tyreSchema
} from './tyre';
export { INSURANCE_RECURRENCE_TYPES, insuranceSchema } from './insurance';
export { PUCC_RECURRENCE_TYPES, pollutionCertificateSchema } from './pucc';
export {
  REMINDER_TYPES,
  REMINDER_SCHEDULES,
  REMINDER_RECURRENCE_TYPES,
  reminderSchema
} from './reminder';
export {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPES,
  NOTIFICATION_SOURCES,
  notificationSchema
} from './notification';

export * from './fuel-overview';
