import { logger } from '$server/config/index';
import { db } from '$server/db/index';
import { sql } from 'drizzle-orm';

/**
 * Database patch to add missing columns to fuel_logs table
 * Adds 'filled' and 'missed_last' columns if they don't exist
 */
export async function applyPatches(): Promise<void> {
  try {
    await addFuelLogColumns();
    await addReminderCustomReasonColumn();
    await addInsuranceIsCompletedColumn();
  } catch (error) {
    logger.error('Error while applying database patches : ', error);
    throw error;
  }
}

/**
 * Add filled and missed_last columns to fuel_logs table if they don't exist
 */
async function addFuelLogColumns(): Promise<void> {
  // First check if the fuel_logs table exists
  const tableExists = await db.all(
    sql`SELECT name FROM sqlite_master WHERE type='table' AND name='fuel_logs'`
  );

  if (tableExists.length === 0) {
    return;
  }

  // Check if columns exist by querying table info
  const tableInfo = await db.all(sql`PRAGMA table_info(fuel_logs)`);

  const existingColumns = tableInfo.map((col: any) => col.name);
  const hasFilledColumn = existingColumns.includes('filled');
  const hasMissedLastColumn = existingColumns.includes('missed_last');

  if (!hasFilledColumn) {
    logger.info("Adding 'filled' column to fuel_logs table...");
    await db.run(sql`ALTER TABLE fuel_logs ADD COLUMN filled INTEGER DEFAULT 1 NOT NULL`);
    logger.info("Successfully added 'filled' column");
  }

  if (!hasMissedLastColumn) {
    logger.info("Adding 'missed_last' column to fuel_logs table...");
    await db.run(sql`ALTER TABLE fuel_logs ADD COLUMN missed_last INTEGER DEFAULT 0 NOT NULL`);
    logger.info("Successfully added 'missed_last' column");
  }
}

/**
 * Add custom_reason column to reminders table if it doesn't exist.
 * Repairs databases where migration 20260407000002 only partially applied
 * (the sent_at statement ran but custom_reason was skipped due to missing statement-breakpoint).
 */
async function addInsuranceIsCompletedColumn(): Promise<void> {
  const tableExists = await db.all(
    sql`SELECT name FROM sqlite_master WHERE type='table' AND name='insurances'`
  );

  if (tableExists.length === 0) {
    return;
  }

  const tableInfo = await db.all(sql`PRAGMA table_info(insurances)`);
  const existingColumns = tableInfo.map((col: any) => col.name);

  if (!existingColumns.includes('is_completed')) {
    logger.info("Adding 'is_completed' column to insurances table...");
    await db.run(
      sql`ALTER TABLE insurances ADD COLUMN is_completed integer DEFAULT false NOT NULL`
    );
    logger.info("Successfully added 'is_completed' column");
  }
}

async function addReminderCustomReasonColumn(): Promise<void> {
  const tableExists = await db.all(
    sql`SELECT name FROM sqlite_master WHERE type='table' AND name='reminders'`
  );

  if (tableExists.length === 0) {
    return;
  }

  const tableInfo = await db.all(sql`PRAGMA table_info(reminders)`);
  const existingColumns = tableInfo.map((col: any) => col.name);

  if (!existingColumns.includes('custom_reason')) {
    logger.info("Adding 'custom_reason' column to reminders table...");
    await db.run(sql`ALTER TABLE reminders ADD COLUMN custom_reason text`);
    logger.info("Successfully added 'custom_reason' column");
  }
}
