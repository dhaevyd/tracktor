import { sqliteTable as table } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';
import { usersTable } from './auth';
import { vehicleTable } from './vehicle';

/** Which vehicles a member or viewer may see. Admins see all and need no rows here. */
export const vehicleAccessTable = table(
  'vehicle_access',
  {
    userId: t
      .text()
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    vehicleId: t
      .text()
      .notNull()
      .references(() => vehicleTable.id, { onDelete: 'cascade' })
  },
  (access) => [t.primaryKey({ columns: [access.userId, access.vehicleId] })]
);
