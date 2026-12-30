import { sql } from 'drizzle-orm';
import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';

import { author, timestamps } from './audit';
import { vehicleTable } from './vehicle';

export const tyreTable = table(
  'tyres',
  {
    id: t
      .text()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    vehicleId: t
      .text()
      .notNull()
      .references(() => vehicleTable.id, { onDelete: 'cascade' }),
    position: t
      .text({
        enum: ['front_left', 'front_right', 'rear_left', 'rear_right', 'spare', 'front', 'rear']
      })
      .notNull(),
    manufacturer: t.text().notNull(),
    model: t.text(),
    size: t.text(),
    dotCode: t.text(),
    manufacturedDate: t.text(),
    fittedDate: t.text().notNull(),
    fittedOdometer: t.integer(),
    treadDepthMm: t.real(),
    pressureValue: t.real(),
    pressureUnit: t
      .text({ enum: ['psi', 'bar'] })
      .notNull()
      .default('psi'),
    condition: t
      .text({ enum: ['good', 'monitor', 'replace_soon', 'unsafe'] })
      .notNull()
      .default('good'),
    status: t
      .text({ enum: ['active', 'replaced'] })
      .notNull()
      .default('active'),
    replacementDate: t.text(),
    replacementOdometer: t.integer(),
    replacementReason: t.text(),
    cost: t.real(),
    notes: t.text(),
    ...author,
    ...timestamps
  },
  (tyre) => [
    t.check(
      'tyre_position_valid',
      sql`${tyre.position} in ('front_left', 'front_right', 'rear_left', 'rear_right', 'spare', 'front', 'rear')`
    ),
    t.check('tyre_pressure_unit_valid', sql`${tyre.pressureUnit} in ('psi', 'bar')`),
    t.check(
      'tyre_condition_valid',
      sql`${tyre.condition} in ('good', 'monitor', 'replace_soon', 'unsafe')`
    ),
    t.check('tyre_status_valid', sql`${tyre.status} in ('active', 'replaced')`),
    t.check(
      'tyre_fitted_odometer_nonnegative',
      sql`${tyre.fittedOdometer} is null or ${tyre.fittedOdometer} >= 0`
    ),
    t.check(
      'tyre_tread_depth_positive',
      sql`${tyre.treadDepthMm} is null or ${tyre.treadDepthMm} > 0`
    ),
    t.check(
      'tyre_pressure_value_positive',
      sql`${tyre.pressureValue} is null or ${tyre.pressureValue} > 0`
    ),
    t.check(
      'tyre_replacement_odometer_nonnegative',
      sql`${tyre.replacementOdometer} is null or ${tyre.replacementOdometer} >= 0`
    ),
    t.check('tyre_cost_nonnegative', sql`${tyre.cost} is null or ${tyre.cost} >= 0`),
    t
      .uniqueIndex('tyres_vehicle_position_active_unique')
      .on(tyre.vehicleId, tyre.position)
      .where(sql`${tyre.status} = 'active'`)
  ]
);
