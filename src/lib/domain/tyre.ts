import { z } from 'zod';

import { optionalText } from './optional-text';
import type { WheelLayout } from './vehicle';

export const CAR_TYRE_POSITIONS = ['front_left', 'front_right', 'rear_left', 'rear_right'] as const;
export const SPARE_TYRE_POSITION = 'spare' as const;
export const MOTORCYCLE_TYRE_POSITIONS = ['front', 'rear'] as const;
export const TYRE_POSITIONS = [
  ...CAR_TYRE_POSITIONS,
  SPARE_TYRE_POSITION,
  ...MOTORCYCLE_TYRE_POSITIONS
] as const;

export const TYRE_PRESSURE_UNITS = ['psi', 'bar'] as const;
export const TYRE_CONDITIONS = ['good', 'monitor', 'replace_soon', 'unsafe'] as const;
export const TYRE_STATUSES = ['active', 'replaced'] as const;
export const MINIMUM_TYRE_TREAD_DEPTH_MM = 1.6;
export const MONITOR_TYRE_TREAD_DEPTH_MM = 2;
export const GOOD_TYRE_TREAD_DEPTH_MM = 3;

export type TyrePosition = (typeof TYRE_POSITIONS)[number];
export type TyreCondition = (typeof TYRE_CONDITIONS)[number];

const TYRE_CONDITION_SEVERITY: Record<TyreCondition, number> = {
  good: 0,
  monitor: 1,
  replace_soon: 2,
  unsafe: 3
};

export function getTyreTreadCondition(
  treadDepthMm: number | null | undefined
): TyreCondition | null {
  if (treadDepthMm === null || treadDepthMm === undefined) return null;
  if (treadDepthMm < MINIMUM_TYRE_TREAD_DEPTH_MM) return 'unsafe';
  if (treadDepthMm < MONITOR_TYRE_TREAD_DEPTH_MM) return 'replace_soon';
  if (treadDepthMm < GOOD_TYRE_TREAD_DEPTH_MM) return 'monitor';
  return 'good';
}

export function applyTyreTreadCondition(
  treadDepthMm: number | null | undefined,
  condition: TyreCondition
): TyreCondition {
  const treadCondition = getTyreTreadCondition(treadDepthMm);
  if (!treadCondition) return condition;
  return TYRE_CONDITION_SEVERITY[treadCondition] > TYRE_CONDITION_SEVERITY[condition]
    ? treadCondition
    : condition;
}

export function getTyrePositions(layout: WheelLayout): readonly TyrePosition[] {
  return layout === 'motorcycle'
    ? MOTORCYCLE_TYRE_POSITIONS
    : ([...CAR_TYRE_POSITIONS, SPARE_TYRE_POSITION] as const);
}

export function isTyrePositionForLayout(
  position: string,
  layout: WheelLayout
): position is TyrePosition {
  return (getTyrePositions(layout) as readonly string[]).includes(position);
}

const optionalNonnegativeNumber = z
  .number()
  .finite()
  .nonnegative()
  .nullable()
  .optional()
  .default(null);
const optionalPositiveNumber = z.number().finite().positive().nullable().optional().default(null);
const optionalDate = z.iso.date().nullable().optional().default(null);

export const tyreSchema = z.object({
  id: z.string().nullable(),
  vehicleId: z.uuid(),
  position: z.enum(TYRE_POSITIONS),
  manufacturer: z.string().trim().min(1).max(100),
  model: optionalText,
  size: optionalText,
  dotCode: optionalText,
  manufacturedDate: optionalDate,
  fittedDate: z.iso.date(),
  fittedOdometer: optionalNonnegativeNumber,
  treadDepthMm: optionalPositiveNumber,
  pressureValue: optionalPositiveNumber,
  pressureUnit: z.enum(TYRE_PRESSURE_UNITS).default('psi'),
  condition: z.enum(TYRE_CONDITIONS).default('good'),
  status: z.enum(TYRE_STATUSES).default('active'),
  replacementDate: optionalDate,
  replacementOdometer: optionalNonnegativeNumber,
  replacementReason: optionalText,
  cost: optionalNonnegativeNumber,
  notes: optionalText
});

export type Tyre = z.infer<typeof tyreSchema>;
export type TyreSchema = typeof tyreSchema;
