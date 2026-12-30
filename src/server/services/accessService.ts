/**
 * Who may do what. The owner and admins: everything. Members: read the vehicles given to them, add
 * records to those, and change or delete only what they added themselves. Viewers: read those vehicles. Anything not listed here is refused.
 */
import { and, eq, inArray, type SQL } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { isManager, type Role } from '$lib/domain/roles';
import * as schema from '../db/schema/index';
import { db } from '../db/index';

export type AccessUser = { id: string; role: Role; mustChangePassword?: boolean };
export type AccessRequest = {
  method: string;
  routeId: string;
  params: Partial<Record<string, string>>;
  body?: unknown;
};

const ADMIN_ONLY = [
  '/api/users',
  '/api/data/',
  '/api/cron/',
  '/api/notification-providers',
  '/api/notifications/',
  '/api/test-email-digest'
];

/** The records that can be addressed under a vehicle, by their part of the route. */
const CHILDREN = {
  'fuel-logs': schema.fuelLogTable,
  'maintenance-logs': schema.maintenanceLogTable,
  insurance: schema.insuranceTable,
  pucc: schema.pollutionCertificateTable,
  'road-tax': schema.roadTaxTable,
  nct: schema.nctTable,
  reminders: schema.reminderTable,
  notifications: schema.notificationTable,
  tyres: schema.tyreTable
} as const;

/** The vehicles a user may see, or null for all of them. */
export async function vehicleScope(user: AccessUser | undefined): Promise<string[] | null> {
  // No user means sign-in is switched off.
  if (!user || isManager(user.role)) return null;
  const rows = await db
    .select()
    .from(schema.vehicleAccessTable)
    .where(eq(schema.vehicleAccessTable.userId, user.id));
  return rows.map((row) => row.vehicleId);
}

type Addressed = { vehicleId: string; createdBy: string | null };

/**
 * The record a route points at below its vehicle: null when it points at none, or at one that does not
 * exist, which the handler reports. 'unknown' for a type of record that is not listed above.
 */
async function addressedRecord(
  routeId: string,
  params: AccessRequest['params']
): Promise<Addressed | null | 'unknown'> {
  const match = /^\/api\/vehicles\/\[id\]\/([^/]+)\/\[(\w+)\]/.exec(routeId);
  if (!match) return null;
  const table = CHILDREN[match[1] as keyof typeof CHILDREN];
  const childId = params[match[2]!];
  if (!table || !childId) return 'unknown';
  const [row] = await db.select().from(table).where(eq(table.id, childId));
  return row
    ? { vehicleId: row.vehicleId, createdBy: 'createdBy' in row ? row.createdBy : null }
    : null;
}

async function addedVehicle(user: AccessUser, vehicleId: string): Promise<boolean> {
  const [vehicle] = await db
    .select({ createdBy: schema.vehicleTable.createdBy })
    .from(schema.vehicleTable)
    .where(eq(schema.vehicleTable.id, vehicleId));
  return vehicle?.createdBy === user.id;
}

export async function isAllowed(user: AccessUser, request: AccessRequest): Promise<boolean> {
  const { method, routeId, params } = request;
  if (routeId === '/api/auth' || routeId === '/api/auth/profile') return true;
  // An admin knows this password: nothing opens until the person has chosen their own.
  if (user.mustChangePassword) return false;
  if (isManager(user.role)) return true;
  const reading = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
  const body = (request.body ?? {}) as { id?: unknown; vehicleId?: unknown };

  if (ADMIN_ONLY.some((prefix) => routeId.startsWith(prefix))) return false;
  if (routeId.startsWith('/api/config')) return reading;

  const scope = (await vehicleScope(user))!;
  if (routeId.startsWith('/api/vehicles/[id]')) {
    if (!params.id || !scope.includes(params.id)) return false;
    // A record must not be moved to another vehicle, or reached through this one.
    if (body.vehicleId !== undefined && body.vehicleId !== params.id) return false;
    const record = await addressedRecord(routeId, params);
    if (record === 'unknown' || (record && record.vehicleId !== params.id)) return false;
    if (reading || routeId.startsWith('/api/vehicles/[id]/notifications')) return true;
    if (routeId === '/api/vehicles/[id]') return false; // removing a vehicle is for admins
    if (user.role !== 'member') return false;
    if (record) return record.createdBy === user.id;
    // The tyre page's picture belongs to the vehicle itself.
    if (routeId.endsWith('/tyre-health-image')) return addedVehicle(user, params.id);
    return true;
  }
  // Lists are narrowed to the user's vehicles by their handlers.
  if (reading) return true;
  if (user.role !== 'member') return false;
  if (routeId === '/api/vehicles') {
    if (method === 'POST') return true;
    return (
      typeof body.id === 'string' && scope.includes(body.id) && (await addedVehicle(user, body.id))
    );
  }
  return routeId === '/api/files';
}

export async function grantVehicle(userId: string, vehicleId: string): Promise<void> {
  await db.insert(schema.vehicleAccessTable).values({ userId, vehicleId }).onConflictDoNothing();
}

/** Where a stored file's name can be recorded. */
function fileColumns() {
  const { fuelLogTable, maintenanceLogTable, insuranceTable, pollutionCertificateTable } = schema;
  const attachment = [
    ...[fuelLogTable, maintenanceLogTable, insuranceTable, pollutionCertificateTable].map(
      (table) => ({ table: table as SQLiteTable, column: table.attachment, owner: table.vehicleId })
    ),
    ...[schema.roadTaxTable, schema.nctTable].map((table) => ({
      table: table as SQLiteTable,
      column: table.attachmentPath,
      owner: table.vehicleId
    }))
  ];
  const { vehicleTable } = schema;
  return [
    ...attachment,
    { table: vehicleTable as SQLiteTable, column: vehicleTable.image, owner: vehicleTable.id },
    {
      table: vehicleTable as SQLiteTable,
      column: vehicleTable.tyreHealthImage,
      owner: vehicleTable.id
    }
  ];
}

export async function canReadFile(
  user: AccessUser | undefined,
  filename: string
): Promise<boolean> {
  const scope = await vehicleScope(user);
  if (scope === null) return true;
  if (scope.length === 0) return false;
  for (const { table, column, owner } of fileColumns()) {
    const where: SQL | undefined = and(eq(column, filename), inArray(owner, scope));
    if ((await db.select({ owner }).from(table).where(where).limit(1)).length) return true;
  }
  return false;
}
