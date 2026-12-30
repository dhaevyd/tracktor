import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { ASSIGNABLE_ROLES, isManager, type AssignableRole } from '$lib/domain/roles';
import type { ApiResponse } from '$lib/response';
import * as schema from '../db/schema/index';
import { db } from '../db/index';
import { AppError, Status } from '../exceptions/AppError';
import type { AccessUser } from './accessService';
import { createSuccessResponse, requireRecord } from './service-response.helper';

type UserChanges = { role?: AssignableRole; vehicleIds?: string[]; password?: string };

const invalid = (message: string) => new AppError(message, Status.BAD_REQUEST);

function checkRole(role: unknown): asserts role is AssignableRole {
  if (!ASSIGNABLE_ROLES.includes(role as AssignableRole)) throw invalid('Unknown role');
}

function checkPassword(password: unknown): asserts password is string {
  if (typeof password !== 'string' || password.length < 6) {
    throw invalid('Password must be at least 6 characters long');
  }
}

async function setVehicles(userId: string, vehicleIds: string[]) {
  const known = new Set(
    (await db.select({ id: schema.vehicleTable.id }).from(schema.vehicleTable)).map((v) => v.id)
  );
  await db.delete(schema.vehicleAccessTable).where(eq(schema.vehicleAccessTable.userId, userId));
  const rows = [...new Set(vehicleIds)]
    .filter((id) => known.has(id))
    .map((vehicleId) => ({ userId, vehicleId }));
  if (rows.length) await db.insert(schema.vehicleAccessTable).values(rows);
}

const findUser = async (id: string) =>
  requireRecord(
    await db.query.usersTable.findFirst({ where: (users, { eq }) => eq(users.id, id) }),
    'User not found'
  );

async function ensureAnotherAdmin(userId: string) {
  const admins = (
    await db
      .select({ id: schema.usersTable.id, role: schema.usersTable.role })
      .from(schema.usersTable)
  ).filter((user) => isManager(user.role));
  if (admins.length === 1 && admins[0]!.id === userId) {
    throw invalid('This is the last admin. Make someone else an admin first.');
  }
}

export const listUsers = async (): Promise<ApiResponse> => {
  const users = await db
    .select({
      id: schema.usersTable.id,
      username: schema.usersTable.username,
      role: schema.usersTable.role
    })
    .from(schema.usersTable);
  const access = await db.select().from(schema.vehicleAccessTable);
  return createSuccessResponse(
    users.map((user) => ({
      ...user,
      vehicleIds: access.filter((row) => row.userId === user.id).map((row) => row.vehicleId)
    }))
  );
};

export const addUser = async (data: {
  username?: unknown;
  password?: unknown;
  role?: unknown;
  vehicleIds?: string[];
}): Promise<ApiResponse> => {
  const username = typeof data.username === 'string' ? data.username.trim() : '';
  if (username.length < 3) throw invalid('Username must be at least 3 characters long');
  checkPassword(data.password);
  checkRole(data.role);
  if (
    await db.query.usersTable.findFirst({
      where: (users, { eq }) => eq(users.username, username)
    })
  ) {
    throw invalid('Username already exists');
  }
  const id = crypto.randomUUID();
  await db.insert(schema.usersTable).values({
    id,
    username,
    role: data.role,
    passwordHash: await bcrypt.hash(data.password, 10),
    mustChangePassword: true
  });
  await setVehicles(id, data.vehicleIds ?? []);
  return createSuccessResponse({ id, username, role: data.role }, 'User added');
};

/** Finds a user who may be changed by someone else: anyone but the owner. */
async function changeable(id: string) {
  const user = await findUser(id);
  if (user.role === 'owner') {
    throw new AppError('Only the owner can change the owner account', Status.FORBIDDEN);
  }
  return user;
}

export const updateUser = async (
  acting: AccessUser,
  id: string,
  changes: UserChanges
): Promise<ApiResponse> => {
  await changeable(id);
  if (changes.role !== undefined) {
    checkRole(changes.role);
    if (changes.role !== 'admin') await ensureAnotherAdmin(id);
  }
  if (changes.password !== undefined) {
    checkPassword(changes.password);
    if (acting.id === id) throw invalid('Change your own password in your profile');
  }
  if (changes.role !== undefined) {
    await db
      .update(schema.usersTable)
      .set({ role: changes.role })
      .where(eq(schema.usersTable.id, id));
  }
  if (changes.password !== undefined) {
    await db
      .update(schema.usersTable)
      .set({ passwordHash: await bcrypt.hash(changes.password, 10), mustChangePassword: true })
      .where(eq(schema.usersTable.id, id));
    await db.delete(schema.sessionsTable).where(eq(schema.sessionsTable.userId, id));
  }
  if (changes.vehicleIds !== undefined) await setVehicles(id, changes.vehicleIds);
  return createSuccessResponse({ id }, 'User updated');
};

export const removeUser = async (acting: AccessUser, id: string): Promise<ApiResponse> => {
  if (acting.id === id) throw invalid('You cannot delete yourself');
  await changeable(id);
  await ensureAnotherAdmin(id);
  await db.delete(schema.sessionsTable).where(eq(schema.sessionsTable.userId, id));
  await db.delete(schema.vehicleAccessTable).where(eq(schema.vehicleAccessTable.userId, id));
  await db.delete(schema.usersTable).where(eq(schema.usersTable.id, id));
  return createSuccessResponse(undefined, 'User deleted');
};

/** Accounts mean nothing with sign-in switched off, and must not be open to everyone then. */
export function requireAccount(user: AccessUser | undefined): AccessUser {
  if (!user) throw new AppError('Sign-in is switched off on this server', Status.FORBIDDEN);
  return user;
}
