// @vitest-environment node
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import * as schema from '$server/db/schema';

const dir = mkdtempSync(path.join(tmpdir(), 'tracktor-access-'));
const db = drizzle({
  connection: { url: `file:${path.join(dir, 't.db')}` },
  casing: 'snake_case',
  schema
});

vi.mock('$server/db', () => ({ db }));
vi.mock('$server/db/index', () => ({ db }));

const access = await import('$server/services/accessService');
const users = await import('$server/services/userService');
const auth = await import('$server/services/authService');
const { addFuelLog, updateFuelLog } = await import('$server/services/fuelLogService');
const { addVehicle, updateVehicle } = await import('$server/services/vehicleService');
const { importDataSet } = await import('$server/services/data-transfer.service');

const MINE = '00000000-0000-4000-8000-00000000000a';
const THEIRS = '00000000-0000-4000-8000-00000000000b';
let admin: { id: string; role: 'admin' };
let member: { id: string; role: 'member' };
let viewer: { id: string; role: 'viewer' };

beforeAll(async () => {
  await migrate(db, { migrationsFolder: 'migrations' });
  await db
    .insert(schema.vehicleTable)
    .values([MINE, THEIRS].map((id) => ({ id, make: 'Test', model: 'Car', year: 2020 })));
  const log = { date: '2026-01-01', cost: 1, fuelAmount: 1, filled: false, missedLast: false };
  await db.insert(schema.fuelLogTable).values([
    { ...log, id: 'mine-log', vehicleId: MINE, attachment: 'mine.pdf' },
    { ...log, id: 'their-log', vehicleId: THEIRS, attachment: 'theirs.pdf' }
  ]);
  await db
    .insert(schema.usersTable)
    .values({ id: 'root', username: 'root', passwordHash: 'x', role: 'admin' });
  admin = { id: 'root', role: 'admin' };
  const make = async (username: string, role: 'member' | 'viewer') =>
    (await users.addUser({ username, password: 'secret1', role, vehicleIds: [MINE] })).data.id;
  member = { id: await make('mem', 'member'), role: 'member' };
  viewer = { id: await make('view', 'viewer'), role: 'viewer' };
  await db.insert(schema.fuelLogTable).values([
    { ...log, id: 'own-log', vehicleId: MINE, createdBy: member.id },
    { ...log, id: 'colleague-log', vehicleId: MINE, createdBy: 'someone-else' },
    { ...log, id: 'viewer-log', vehicleId: MINE, createdBy: viewer.id }
  ]);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const LOGS = '/api/vehicles/[id]/fuel-logs';
const LOG = `${LOGS}/[logId]`;
type User = Parameters<typeof access.isAllowed>[0];
const can = (user: User, method: string, routeId: string, params = {}, body?: unknown) =>
  access.isAllowed(user, { method, routeId, params, body });

describe('who may do what', () => {
  it('lets an admin do anything', async () => {
    expect(await can(admin, 'DELETE', '/api/vehicles/[id]', { id: THEIRS })).toBe(true);
    expect(await can(admin, 'PUT', '/api/config')).toBe(true);
  });

  it('keeps settings, providers, data and accounts to admins', async () => {
    for (const user of [member, viewer]) {
      for (const [method, route] of [
        ['PUT', '/api/config'],
        ['GET', '/api/notification-providers'],
        ['GET', '/api/users'],
        ['POST', '/api/data/export'],
        ['POST', '/api/data/import'],
        ['POST', '/api/cron/reload']
      ]) {
        expect(await can(user, method!, route!), `${user.role} ${method} ${route}`).toBe(false);
      }
      expect(await can(user, 'GET', '/api/config')).toBe(true);
      expect(await can(user, 'PUT', '/api/auth/profile')).toBe(true);
    }
  });

  it('limits people to their own vehicles', async () => {
    expect(await can(member, 'GET', LOGS, { id: MINE })).toBe(true);
    expect(await can(member, 'GET', LOGS, { id: THEIRS })).toBe(false);
  });

  it('lets a member write records but not delete the vehicle', async () => {
    expect(await can(member, 'POST', LOGS, { id: MINE }, { vehicleId: MINE })).toBe(true);
    expect(await can(member, 'DELETE', '/api/vehicles/[id]', { id: MINE })).toBe(false);
    expect(await can(member, 'PATCH', '/api/vehicles/[id]', { id: MINE })).toBe(false); // its tabs
  });

  it('lets a member change only the records they added themselves', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const on = (logId: string, user: User = member) =>
        can(user, method, LOG, { id: MINE, logId });
      expect(await on('own-log'), method).toBe(true);
      expect(await on('colleague-log'), method).toBe(false);
      expect(await on('mine-log'), `${method} from before authors were kept`).toBe(false);
      expect(await on('colleague-log', admin), method).toBe(true);
      expect(await on('viewer-log', viewer), method).toBe(false);
    }
    expect(await can(member, 'GET', LOG, { id: MINE, logId: 'colleague-log' })).toBe(true);
  });

  it('lets a member replace only a tyre they added', async () => {
    const tyre = { vehicleId: MINE, manufacturer: 'M', fittedDate: '2026-01-01' };
    await db.insert(schema.tyreTable).values([
      { ...tyre, id: 'own-tyre', position: 'front_left', createdBy: member.id },
      { ...tyre, id: 'old-tyre', position: 'front_right' }
    ]);
    const route = '/api/vehicles/[id]/tyres/[tyreId]/replace';
    expect(await can(member, 'POST', route, { id: MINE, tyreId: 'own-tyre' })).toBe(true);
    expect(await can(member, 'POST', route, { id: MINE, tyreId: 'old-tyre' })).toBe(false);
  });

  it('lets a member edit a vehicle only if they added it', async () => {
    const image = '/api/vehicles/[id]/tyre-health-image';
    expect(await can(member, 'PUT', '/api/vehicles', {}, { id: MINE })).toBe(false);
    expect(await can(member, 'POST', image, { id: MINE })).toBe(false);
    const { data } = await addVehicle(
      { make: 'Own', model: 'Car', year: 2020 } as never,
      member.id
    );
    await access.grantVehicle(member.id, data.id);
    expect(await can(member, 'PUT', '/api/vehicles', {}, { id: data.id })).toBe(true);
    expect(await can(member, 'POST', image, { id: data.id })).toBe(true);
    expect(await can(member, 'DELETE', '/api/vehicles/[id]', { id: data.id })).toBe(false);
  });

  it('never lets the author be chosen or changed by whoever sends the record', async () => {
    const log = { date: '2026-02-01', odometer: 1, fuelAmount: 1, cost: 1, filled: false };
    const sent = { ...log, missedLast: false, notes: null, attachment: null, createdBy: 'forged' };
    const added = (await addFuelLog(MINE, sent, member.id)).data;
    expect(added.createdBy).toBe(member.id);
    const moved = { ...sent, id: 'other', vehicleId: THEIRS };
    expect((await updateFuelLog(MINE, added.id, moved)).data).toMatchObject({
      id: added.id,
      vehicleId: MINE,
      createdBy: member.id
    });
    const vehicle = (await addVehicle({ make: 'A', model: 'B', year: 2020 } as never)).data;
    const claimed = { ...vehicle, createdBy: member.id };
    expect((await updateVehicle(vehicle.id, claimed)).data.createdBy).toBeNull();
  });

  it('lets a viewer read and mark notifications, nothing else', async () => {
    expect(await can(viewer, 'GET', LOGS, { id: MINE })).toBe(true);
    expect(await can(viewer, 'POST', LOGS, { id: MINE })).toBe(false);
    expect(await can(viewer, 'POST', '/api/files')).toBe(false);
    expect(await can(viewer, 'PUT', '/api/vehicles/[id]/notifications', { id: MINE })).toBe(true);
  });

  it('does not let another vehicle be reached through an allowed one', async () => {
    const through = { id: MINE, logId: 'their-log' };
    for (const method of ['GET', 'PUT', 'DELETE']) {
      expect(await can(member, method, LOG, through), method).toBe(false);
    }
    expect(await can(member, 'GET', LOG, { id: MINE, logId: 'mine-log' })).toBe(true);
    // neither by moving a record there, nor by editing that vehicle through the collection
    expect(
      await can(member, 'PUT', LOG, { id: MINE, logId: 'mine-log' }, { vehicleId: THEIRS })
    ).toBe(false);
    expect(await can(member, 'PUT', '/api/vehicles', {}, { id: THEIRS })).toBe(false);
  });

  it('refuses a record type it does not know', async () => {
    expect(
      await can(member, 'GET', '/api/vehicles/[id]/secrets/[secretId]', { id: MINE, secretId: 'x' })
    ).toBe(false);
  });

  it('only serves files belonging to their vehicles', async () => {
    expect(await access.canReadFile(member, 'mine.pdf')).toBe(true);
    expect(await access.canReadFile(member, 'theirs.pdf')).toBe(false);
    expect(await access.canReadFile(admin, 'theirs.pdf')).toBe(true);
  });
});

describe('managing accounts', () => {
  it('never loses the last admin, or lets anyone delete themselves', async () => {
    await expect(users.updateUser(admin, 'root', { role: 'member' })).rejects.toThrow(
      /last admin/i
    );
    await expect(users.removeUser(member, 'root')).rejects.toThrow(/last admin/i);
    await expect(users.removeUser(admin, 'root')).rejects.toThrow(/yourself/i);
  });

  it('protects the owner from other admins, and never hands the role out', async () => {
    await db
      .insert(schema.usersTable)
      .values({ id: 'own', username: 'own', passwordHash: 'x', role: 'owner' });
    for (const change of [{ role: 'viewer' as const }, { password: 'secret9' }]) {
      await expect(users.updateUser(admin, 'own', change)).rejects.toThrow(/owner/i);
    }
    await expect(users.removeUser(admin, 'own')).rejects.toThrow(/owner/i);
    await expect(users.updateUser(admin, member.id, { role: 'owner' as never })).rejects.toThrow(
      /role/i
    );
    await expect(
      users.addUser({ username: 'boss', password: 'secret1', role: 'owner' })
    ).rejects.toThrow(/role/i);
    expect(await can({ id: 'own', role: 'owner' }, 'PUT', '/api/config')).toBe(true);
  });

  it('signs a person out when their password is reset, and drops their access when removed', async () => {
    const added = await users.addUser({
      username: 'temp',
      password: 'secret1',
      role: 'viewer',
      vehicleIds: [MINE]
    });
    const id = added.data.id;
    await db.insert(schema.sessionsTable).values({ id: 's', userId: id, expiresAt: 2_000_000_000 });
    await users.updateUser(admin, id, { password: 'secret2' });
    expect(await db.select().from(schema.sessionsTable)).toEqual([]);
    await users.removeUser(admin, id);
    const left = (await users.listUsers()).data as { username: string }[];
    expect(left.map((user) => user.username)).not.toContain('temp');
    const access = await db.select().from(schema.vehicleAccessTable);
    expect(access.some((row) => row.userId === id)).toBe(false);
  });

  it('makes a new person choose their own password before anything else', async () => {
    const { data } = await users.addUser({ username: 'fresh', password: 'given-1', role: 'admin' });
    const signIn = async (password: string) =>
      (await auth.loginUser('fresh', password)).data.user as Parameters<typeof can>[0];

    const before = await signIn('given-1');
    expect(before).toMatchObject({ mustChangePassword: true, onboarded: false });
    expect(await can(before, 'GET', '/api/vehicles')).toBe(false);
    expect(await can(before, 'PUT', '/api/auth/profile')).toBe(true);
    await expect(auth.updateUserProfile(data.id, { onboarded: true })).rejects.toThrow(/password/i);
    await expect(auth.updateUserProfile(data.id, { newPassword: 'given-1' })).rejects.toThrow(
      /different/i
    );

    await auth.updateUserProfile(data.id, { newPassword: 'their-own' });
    await auth.updateUserProfile(data.id, { onboarded: true });
    const after = await signIn('their-own');
    expect(after).toMatchObject({ mustChangePassword: false, onboarded: true });
    expect(await can(after, 'GET', '/api/vehicles')).toBe(true);
    // from now on the usual rule applies
    await expect(auth.updateUserProfile(data.id, { newPassword: 'another' })).rejects.toThrow(
      /current password/i
    );
  });

  it('restores a backup made before roles without locking everyone out', async () => {
    const vehicles = await db.select().from(schema.vehicleTable);
    await importDataSet({
      vehicles,
      users: [{ id: 'old', username: 'old-owner', passwordHash: 'x' }]
    });
    expect(await db.select().from(schema.usersTable)).toMatchObject([
      { role: 'owner', onboarded: true, mustChangePassword: false }
    ]);
  });
});

describe('first accounts', () => {
  /** A database at the version before roles, optionally with accounts, then upgraded. */
  async function upgraded(accounts: string[]) {
    const old = path.join(dir, `old-${accounts.length}`);
    cpSync('migrations', old, { recursive: true });
    const journalFile = path.join(old, 'meta/_journal.json');
    const journal = JSON.parse(readFileSync(journalFile, 'utf8'));
    const roles = journal.entries.findIndex((e: { tag: string }) => e.tag.includes('user_roles'));
    journal.entries = journal.entries.slice(0, roles);
    writeFileSync(journalFile, JSON.stringify(journal));
    const fresh = drizzle({
      connection: { url: `file:${path.join(dir, `up-${accounts.length}.db`)}` },
      casing: 'snake_case',
      schema
    });
    await migrate(fresh, { migrationsFolder: old });
    for (const name of accounts) {
      await fresh.run(
        `insert into users (id, username, password_hash) values ('${name}', '${name}', 'x')`
      );
    }
    await migrate(fresh, { migrationsFolder: 'migrations' });
    return fresh.select().from(schema.usersTable);
  }

  it('makes the account of an existing install its owner, already set up', async () => {
    expect(await upgraded(['first', 'second'])).toMatchObject([
      { id: 'first', role: 'owner', onboarded: true, mustChangePassword: false },
      { id: 'second', role: 'admin', onboarded: true }
    ]);
  });

  it('makes the first account of a new install an admin who still has to set up', async () => {
    expect(await upgraded([])).toEqual([]);
    await db.delete(schema.sessionsTable);
    await db.delete(schema.usersTable);
    await auth.createUser('newcomer', 'secret1');
    expect(await db.select().from(schema.usersTable)).toMatchObject([
      { role: 'admin', onboarded: false, mustChangePassword: false }
    ]);
    await expect(auth.createUser('second', 'secret1')).rejects.toThrow(/closed/i);
  });
});
