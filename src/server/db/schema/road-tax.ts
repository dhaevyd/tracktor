import { sql } from 'drizzle-orm';
import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';

import { author, timestamps } from './audit';
import { vehicleTable } from './vehicle';

export const roadTaxTable = table(
  'road_tax_records',
  {
    id: t
      .text()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    vehicleId: t
      .text()
      .notNull()
      .references(() => vehicleTable.id, { onDelete: 'cascade' }),
    renewalDate: t.text().notNull(),
    expiryDate: t.text().notNull(),
    amountPaid: t.real().notNull(),
    referenceNumber: t.text(),
    paymentMethod: t.text(),
    notes: t.text(),
    attachmentPath: t.text(),
    isCompleted: t.integer({ mode: 'boolean' }).notNull().default(false),
    ...author,
    ...timestamps
  },
  (record) => [t.check('road_tax_amount_paid_nonnegative', sql`${record.amountPaid} >= 0`)]
);
