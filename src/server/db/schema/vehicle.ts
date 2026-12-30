import { sql } from 'drizzle-orm';
import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';
import type { OptionalFeature } from '../../../lib/domain/features';
import { author, timestamps } from './audit';

export const vehicleTable = table(
  'vehicles',
  {
    id: t
      .text()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    make: t.text().notNull(),
    model: t.text().notNull(),
    year: t.integer().notNull(),
    licensePlate: t.text(),
    licensePlateCountry: t.text(),
    vin: t.text(),
    color: t.text(),
    odometer: t.integer(),
    image: t.text(),
    tyreHealthImage: t.text(),
    fuelType: t
      .text({
        enum: ['petrol', 'diesel', 'electric', 'lpg', 'cng']
      })
      .notNull()
      .default('petrol'),
    wheelLayout: t
      .text({ enum: ['car', 'motorcycle'] })
      .notNull()
      .default('car'),
    customFields: t.text(),
    /** Tabs switched off for this vehicle only. */
    hiddenFeatures: t.text({ mode: 'json' }).$type<OptionalFeature[]>().notNull().default([]),
    ...author,
    ...timestamps
  },
  (vehicle) => [
    t.check('vehicle_wheel_layout_valid', sql`${vehicle.wheelLayout} in ('car', 'motorcycle')`)
  ]
);
