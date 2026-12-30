import { describe, expect, it } from 'vitest';
import * as phone from '$lib/mobile/backend/shims/crypto-service';
// Relative path on purpose: the alias would give the phone version.
// @ts-expect-error: the query only gets this file past the phone swap.
import * as web from '../../server/services/crypto.service.ts?web';

describe('encrypted exports', () => {
  it('open on the phone when made by the web app, and the other way round', async () => {
    expect(await phone.decrypt(await web.encrypt('héllo €', 'pw'), 'pw')).toBe('héllo €');
    expect(await web.decrypt(await phone.encrypt('héllo €', 'pw'), 'pw')).toBe('héllo €');
  });

  it('refuse a wrong password', async () => {
    await expect(phone.decrypt(await phone.encrypt('x', 'pw'), 'other')).rejects.toThrow();
  });
});
