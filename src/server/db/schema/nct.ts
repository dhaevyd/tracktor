import { sql } from 'drizzle-orm';
import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';

import { author, timestamps } from './audit';
import { vehicleTable } from './vehicle';

export const nctTable = table(
  'nct_records',
  {
    id: t
      .text()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    vehicleId: t
      .text()
      .notNull()
      .references(() => vehicleTable.id, { onDelete: 'cascade' }),
    testDate: t.text().notNull(),
    expiryDate: t.text().notNull(),
    result: t
      .text({ enum: ['pass', 'fail', 'conditional', 'not_recorded'] })
      .notNull()
      .default('not_recorded'),
    testCentre: t.text(),
    certificateNumber: t.text(),
    odometer: t.integer(),
    cost: t.real(),
    notes: t.text(),
    attachmentPath: t.text(),
    renewalStatus: t
      .text({ enum: ['active', 'pending', 'booked', 'completed'] })
      .notNull()
      .default('active'),
    bookedDate: t.text(),
    bookedTime: t.text(),
    bookedCentre: t.text(),
    ...author,
    ...timestamps
  },
  (record) => [
    t.check(
      'nct_result_valid',
      sql`${record.result} in ('pass', 'fail', 'conditional', 'not_recorded')`
    ),
    t.check('nct_odometer_nonnegative', sql`${record.odometer} is null or ${record.odometer} >= 0`),
    t.check('nct_cost_nonnegative', sql`${record.cost} is null or ${record.cost} >= 0`)
  ]
);
