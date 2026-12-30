import { sql } from 'drizzle-orm';
import * as t from 'drizzle-orm/sqlite-core';

export const timestamps = {
  created_at: t
    .text()
    .$defaultFn(() => sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updated_at: t
    .text()
    .$onUpdateFn(() => sql`CURRENT_TIMESTAMP`)
    .notNull()
};

/** Who added the record. Empty for records older than this column, which only admins may change. */
export const author = { createdBy: t.text() };
