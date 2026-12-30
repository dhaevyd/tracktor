import { addMonths, startOfMonth, subMonths } from 'date-fns';

import type { FuelLog } from './fuel';

export const FUEL_OVERVIEW_PERIODS = [1, 3, 6, 9, 12] as const;
export type FuelOverviewPeriod = (typeof FUEL_OVERVIEW_PERIODS)[number];
export type MileageFormat = 'distance-per-fuel' | 'fuel-per-distance' | 'uk-mpg';

export interface FuelOverviewOptions {
  months: FuelOverviewPeriod;
  now?: Date;
  mileageFormat: MileageFormat;
  distanceUnit?: string;
  volumeUnit?: string;
}

export interface FuelOverviewPoint {
  id: string | null;
  date: Date;
  cost: number;
  filled: boolean;
  missedLast: boolean;
  odometer: number | null;
  economy: number | null;
  rollingEconomy: number | null;
}

export interface FuelOverviewTrend {
  direction: 'improved' | 'declined' | 'stable';
  percentage: number;
}

export interface MonthlyFuelActivity {
  date: Date;
  label: string;
  spend: number;
  distance: number | null;
  fuelAdded: number;
  averageFuelPrice: number | null;
}

export interface FuelOverviewStats {
  months: FuelOverviewPeriod;
  start: Date;
  end: Date;
  averageEconomy: number | null;
  costPer100Distance: number | null;
  fuelSpend: number;
  distance: number | null;
  fuelAdded: number;
  averageFuelPrice: number | null;
  monthlyActivity: MonthlyFuelActivity[];
  trend: FuelOverviewTrend | null;
  points: FuelOverviewPoint[];
}

interface EconomySegment {
  startIndex: number;
  endIndex: number;
  endDate: Date;
  distance: number;
  fuel: number;
}

function round(value: number): number {
  return Number(value.toFixed(2));
}

function validDate(log: FuelLog): Date {
  return log.date instanceof Date ? log.date : new Date(log.date);
}

function sortedLogs(logs: FuelLog[]): FuelLog[] {
  return [...logs].sort((a, b) => {
    const dateDifference = validDate(a).getTime() - validDate(b).getTime();
    if (dateDifference !== 0) return dateDifference;
    return (a.odometer ?? 0) - (b.odometer ?? 0);
  });
}

function economyValue(
  distance: number,
  fuel: number,
  mileageFormat: MileageFormat,
  distanceUnit?: string,
  volumeUnit?: string
): number {
  if (mileageFormat === 'fuel-per-distance') return (fuel / distance) * 100;
  if (mileageFormat === 'uk-mpg' && distanceUnit === 'mile' && volumeUnit === 'liter') {
    return (distance / fuel) * 4.546;
  }
  return distance / fuel;
}

function buildSegments(logs: FuelLog[]): EconomySegment[] {
  const segments: EconomySegment[] = [];
  logs.forEach((current, index) => {
    if (
      index === 0 ||
      !current.filled ||
      current.missedLast ||
      current.odometer === null ||
      current.fuelAmount === null
    ) {
      return;
    }

    let startIndex = -1;
    for (let candidateIndex = index - 1; candidateIndex >= 0; candidateIndex -= 1) {
      const candidate = logs[candidateIndex]!;
      if (candidate.filled && candidate.odometer !== null) {
        startIndex = candidateIndex;
        break;
      }
      if (candidate.missedLast) break;
    }
    if (startIndex < 0) return;

    const distance = current.odometer - logs[startIndex]!.odometer!;
    const fuel = logs
      .slice(startIndex + 1, index + 1)
      .reduce((sum, log) => sum + (log.fuelAmount ?? 0), 0);
    if (distance <= 0 || fuel <= 0) return;

    segments.push({ startIndex, endIndex: index, endDate: validDate(current), distance, fuel });
  });
  return segments;
}

const ESTIMATE_MAX_FILLS = 5;
const ESTIMATE_MIN_FILLS = 3;

/**
 * Distance driven and fuel bought over the last few fills before `index`, or null when there
 * are too few to average. Fuel bought at a fill is what gets driven until the next one.
 */
export function recentFills(
  logs: { odometer: number | null; fuelAmount: number | null; missedLast: boolean }[],
  index: number
): { distance: number; fuel: number } | null {
  let fuel = 0;
  let found: { distance: number; fuel: number } | null = null;
  for (let i = index - 1; i >= 0 && index - i <= ESTIMATE_MAX_FILLS; i--) {
    const { odometer, fuelAmount, missedLast } = logs[i]!;
    if (fuelAmount === null) break;
    fuel += fuelAmount;
    const distance = odometer === null ? 0 : logs[index]!.odometer! - odometer;
    if (index - i >= ESTIMATE_MIN_FILLS && distance > 0) found = { distance, fuel };
    if (missedLast) break; // nothing before a gap can be trusted
  }
  return found;
}

/** Stretches ending on a partial fill that no full-to-full segment already covers. */
function partialSegments(logs: FuelLog[], full: EconomySegment[]): EconomySegment[] {
  return logs.flatMap((current, index) => {
    const previous = logs[index - 1];
    if (!previous || current.filled || current.missedLast) return [];
    if (full.some((segment) => segment.startIndex < index && index <= segment.endIndex)) return [];
    if (current.odometer === null || previous.odometer === null || !previous.fuelAmount) return [];
    const distance = current.odometer - previous.odometer;
    if (distance <= 0) return [];
    return [
      {
        startIndex: index - 1,
        endIndex: index,
        endDate: validDate(current),
        distance,
        fuel: previous.fuelAmount
      }
    ];
  });
}

function aggregateEconomy(
  segments: EconomySegment[],
  start: Date,
  end: Date,
  options: FuelOverviewOptions,
  endExclusive = false
): number | null {
  const included = segments.filter((segment) => {
    const time = segment.endDate.getTime();
    return time >= start.getTime() && (endExclusive ? time < end.getTime() : time <= end.getTime());
  });
  if (included.length === 0) return null;
  const distance = included.reduce((sum, segment) => sum + segment.distance, 0);
  const fuel = included.reduce((sum, segment) => sum + segment.fuel, 0);
  return round(
    economyValue(distance, fuel, options.mileageFormat, options.distanceUnit, options.volumeUnit)
  );
}

function periodDistance(logs: FuelLog[], start: Date, end: Date): number | null {
  const readings = logs.filter(
    (log) => log.odometer !== null && validDate(log).getTime() <= end.getTime()
  );
  const inPeriod = readings.filter((log) => validDate(log).getTime() >= start.getTime());
  if (inPeriod.length === 0) return null;

  const beforePeriod = readings.filter((log) => validDate(log).getTime() < start.getTime());
  const startReading = beforePeriod.at(-1) ?? inPeriod[0];
  const endReading = inPeriod.at(-1);
  if (!startReading || !endReading || startReading === endReading) return null;
  const distance = endReading.odometer! - startReading.odometer!;
  return distance > 0 ? distance : null;
}

function monthlyActivity(
  logs: FuelLog[],
  months: FuelOverviewPeriod,
  start: Date,
  end: Date
): MonthlyFuelActivity[] {
  return Array.from({ length: months }, (_, index) => {
    const bucketStart = addMonths(start, index);
    const bucketEnd = index === months - 1 ? end : addMonths(bucketStart, 1);
    const bucketLogs = logs.filter((log) => {
      const time = validDate(log).getTime();
      return (
        time >= bucketStart.getTime() &&
        (index === months - 1 ? time <= bucketEnd.getTime() : time < bucketEnd.getTime())
      );
    });
    const spend = round(bucketLogs.reduce((sum, log) => sum + (log.cost || 0), 0));
    const fuelAdded = round(bucketLogs.reduce((sum, log) => sum + (log.fuelAmount ?? 0), 0));

    return {
      date: bucketStart,
      label: bucketStart.toLocaleDateString('en', { month: 'short' }),
      spend,
      distance: periodDistance(logs, bucketStart, bucketEnd),
      fuelAdded,
      averageFuelPrice: fuelAdded > 0 ? round(spend / fuelAdded) : null
    };
  });
}

export function getFuelOverviewPeriodBounds(
  months: FuelOverviewPeriod,
  now = new Date()
): { start: Date; end: Date } {
  const end = new Date(now);
  return { start: startOfMonth(subMonths(end, months - 1)), end };
}

export function calculateFuelOverview(
  inputLogs: FuelLog[],
  options: FuelOverviewOptions
): FuelOverviewStats {
  const logs = sortedLogs(inputLogs);
  const { start, end } = getFuelOverviewPeriodBounds(options.months, options.now);
  const previousStart = subMonths(start, options.months);
  const periodLogs = logs.filter((log) => {
    const time = validDate(log).getTime();
    return time >= start.getTime() && time <= end.getTime();
  });
  const fullSegments = buildSegments(logs);
  const segments = [...fullSegments, ...partialSegments(logs, fullSegments)];
  const averageEconomy = aggregateEconomy(segments, start, end, options);
  const previousEconomy = aggregateEconomy(segments, previousStart, start, options, true);
  const distance = periodDistance(logs, start, end);
  const fuelSpend = round(periodLogs.reduce((sum, log) => sum + (log.cost || 0), 0));
  const fuelAdded = round(periodLogs.reduce((sum, log) => sum + (log.fuelAmount ?? 0), 0));
  const averageFuelPrice = fuelAdded > 0 ? round(fuelSpend / fuelAdded) : null;
  const costPer100Distance = distance ? round((fuelSpend / distance) * 100) : null;
  const activity = monthlyActivity(logs, options.months, start, end);

  let trend: FuelOverviewTrend | null = null;
  if (averageEconomy !== null && previousEconomy !== null && previousEconomy !== 0) {
    const difference = averageEconomy - previousEconomy;
    const improved =
      options.mileageFormat === 'fuel-per-distance' ? difference < 0 : difference > 0;
    trend = {
      direction: difference === 0 ? 'stable' : improved ? 'improved' : 'declined',
      percentage: round(Math.abs((difference / previousEconomy) * 100))
    };
  }

  let cumulativeDistance = 0;
  let cumulativeFuel = 0;
  const segmentByEndIndex = new Map(segments.map((segment) => [segment.endIndex, segment]));
  const pointByLog = new Map<FuelLog, FuelOverviewPoint>();
  logs.forEach((log, index) => {
    const segment = segmentByEndIndex.get(index);
    if (segment && segment.endDate.getTime() >= start.getTime()) {
      cumulativeDistance += segment.distance;
      cumulativeFuel += segment.fuel;
    }
    // One partial stretch is too noisy to plot, so partial fills show the recent average.
    const measured = log.filled
      ? segment
      : log.missedLast || log.odometer === null || log.fuelAmount === null
        ? null
        : recentFills(logs, index);
    const economy = measured
      ? round(
          economyValue(
            measured.distance,
            measured.fuel,
            options.mileageFormat,
            options.distanceUnit,
            options.volumeUnit
          )
        )
      : null;
    pointByLog.set(log, {
      id: log.id,
      date: validDate(log),
      cost: log.cost,
      filled: log.filled,
      missedLast: log.missedLast,
      odometer: log.odometer,
      economy,
      rollingEconomy:
        cumulativeDistance > 0 && cumulativeFuel > 0
          ? round(
              economyValue(
                cumulativeDistance,
                cumulativeFuel,
                options.mileageFormat,
                options.distanceUnit,
                options.volumeUnit
              )
            )
          : null
    });
  });

  return {
    months: options.months,
    start,
    end,
    averageEconomy,
    costPer100Distance,
    fuelSpend,
    distance,
    fuelAdded,
    averageFuelPrice,
    monthlyActivity: activity,
    trend,
    points: periodLogs.map((log) => pointByLog.get(log)!)
  };
}
