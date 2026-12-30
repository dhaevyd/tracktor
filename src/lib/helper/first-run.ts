/** What the server's first-run setup and the phone's walkthrough have in common. */
import { DEFAULT_INSPECTION_NAME } from '$lib/domain/config';
import * as m from '$lib/paraglide/messages';

/** Sensible units for a browser language such as `en-GB`. */
export function regionUnits(language: string) {
  const region = language.split('-')[1] ?? '';
  const currencies: Record<string, string> = { GB: 'GBP', US: 'USD', IN: 'INR', CH: 'CHF' };
  return {
    currency: currencies[region] ?? 'EUR',
    unitOfDistance: region === 'US' || region === 'GB' ? 'mile' : 'kilometer',
    unitOfVolume: region === 'US' ? 'gallon' : 'liter',
    dateFormat: region === 'US' ? 'MM/dd/yyyy' : 'dd/MM/yyyy'
  };
}

/** The inspection's likely name for a browser language; the default covers the rest. */
export const regionInspectionName = (language: string) =>
  language.endsWith('-GB') ? 'MOT' : DEFAULT_INSPECTION_NAME;

export const DATE_FORMATS = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd MMM yyyy'].map(
  (value) => ({ value, label: value })
);

/** The tabs that can be left out at first run, and whether each starts switched on. */
export const firstRunSections = () => [
  { key: 'featureInsurance', label: () => m.nav_insurance(), on: true },
  { key: 'featureRoadTax', label: () => m.nav_road_tax(), on: true },
  { key: 'featureNct', label: () => m.inspection_section(), on: true },
  { key: 'featurePucc', label: () => m.nav_pollution(), on: false }
];

/** The mileage field's label, with the unit chosen a step earlier. */
export const mileageLabel = (unitOfDistance: string) =>
  `${m.vehicle_form_odometer_label()} (${unitOfDistance === 'mile' ? 'miles' : 'km'})`;

export const emptyVehicle = () => ({
  make: '',
  model: '',
  year: '',
  licensePlate: '',
  fuelType: 'petrol',
  odometer: ''
});

export const fuelTypeOptions = () => [
  { value: 'petrol', label: m.fuel_type_petrol() },
  { value: 'diesel', label: m.fuel_type_diesel() },
  { value: 'electric', label: m.fuel_type_electric() },
  { value: 'lpg', label: m.fuel_type_lpg() },
  { value: 'cng', label: m.fuel_type_cng() }
];

/** A mileage as people write it, such as "214,500 km". Undefined when it is not a number. */
export function readMileage(text: string): number | null | undefined {
  const written = text.trim().replace(/\s*(km|kms|mi|miles)\.?$/i, '');
  if (!written) return null;
  const plain = written.replace(/[\s,.'’](?=\d{3}(\D|$))/g, '').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(plain) ? Math.round(Number(plain)) : undefined;
}

/** The vehicle to save, or what has to be put right first. */
export function readVehicle(vehicle: ReturnType<typeof emptyVehicle>) {
  const year = Number(vehicle.year);
  const plausibleYear = year >= 1900 && year <= new Date().getFullYear() + 1;
  if (!vehicle.make.trim() || !vehicle.model.trim() || !Number.isInteger(year) || !plausibleYear) {
    return { problem: m.phone_vehicle_needed() };
  }
  const odometer = readMileage(vehicle.odometer);
  if (odometer === undefined) return { problem: m.setup_mileage_invalid() };
  const payload = {
    make: vehicle.make.trim(),
    model: vehicle.model.trim(),
    year,
    licensePlate: vehicle.licensePlate.trim().toUpperCase() || null,
    fuelType: vehicle.fuelType,
    odometer
  };
  return { payload };
}
