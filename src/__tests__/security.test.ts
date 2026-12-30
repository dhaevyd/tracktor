import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  getUsersCount: vi.fn(),
  validateSession: vi.fn()
}));

vi.mock('$server/services/authService', () => auth);
vi.mock('$lib/config/env.server', () => ({
  env: { DISABLE_AUTH: false },
  serverEnv: { CORS_ORIGINS: ['*'] }
}));

import { AuthMiddleware } from '$server/middlewares/auth';
import { LoginThrottle } from '$server/utils/login-throttle';
import { rowsToRestore } from '$server/services/data-restore.helper';

function request(path: string, routeId: string | null) {
  return {
    url: new URL(`http://app.test${path}`),
    route: { id: routeId },
    request: new Request(`http://app.test${path}`),
    cookies: { get: () => undefined },
    locals: {}
  } as never;
}

const status = async (path: string, routeId: string | null) =>
  (await new AuthMiddleware().handle(request(path, routeId))).response?.status ?? 200;

describe('API login requirement', () => {
  beforeEach(() => {
    auth.getUsersCount.mockResolvedValue({ data: { hasUsers: true } });
  });

  it.each([
    ['/%61pi/vehicles', '/api/vehicles'],
    ['/ar/api/vehicles', '/api/vehicles'],
    ['/base/api/data/export', '/api/data/export'],
    ['/api/files/policy.pdf', '/api/files/[filename]']
  ])('requires a session for %s', async (path, routeId) => {
    expect(await status(path, routeId)).toBe(401);
  });

  it.each([
    ['/api/auth', '/api/auth'],
    ['/api/auth/register', '/api/auth/register'],
    ['/api/health', '/api/health'],
    ['/api/config/branding', '/api/config/branding'],
    ['/dashboard', '/dashboard']
  ])('leaves %s open', async (path, routeId) => {
    expect(await status(path, routeId)).toBe(200);
  });
});

describe('login throttle', () => {
  it('blocks after repeated failures, then recovers', () => {
    const throttle = new LoginThrottle(3, 1000);
    for (let i = 0; i < 3; i++) expect(throttle.attempt('a', 0)).toBe(true);
    expect(throttle.attempt('a', 1)).toBe(false);
    expect(throttle.attempt('b', 1)).toBe(true);
    expect(throttle.attempt('a', 1001)).toBe(true);
  });

  it('forgets failures after a successful login', () => {
    const throttle = new LoginThrottle(2, 1000);
    throttle.attempt('a', 0);
    throttle.attempt('a', 0);
    throttle.succeeded('a');
    expect(throttle.attempt('a', 0)).toBe(true);
  });
});

describe('restoring a backup', () => {
  const existing = [{ vehicleId: 'kept' }, { vehicleId: 'gone' }];

  it('uses the rows in the backup when it has them', () => {
    expect(rowsToRestore([], existing, new Set(['kept']))).toEqual([]);
  });

  it('keeps current rows for restored vehicles when an older backup lacks the table', () => {
    expect(rowsToRestore(undefined, existing, new Set(['kept']))).toEqual([{ vehicleId: 'kept' }]);
  });
});
