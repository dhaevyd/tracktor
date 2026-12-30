import { describe, expect, it } from 'vitest';
import { healthUrl, isHealthReply, parseServerAddress } from '$lib/mobile/server-address';

describe('server address', () => {
  it.each([
    ['192.168.1.10:4333', 'http://192.168.1.10:4333', true],
    ['10.0.2.2:4333', 'http://10.0.2.2:4333', true],
    ['100.100.1.2', 'http://100.100.1.2', true],
    ['nas.local:4333', 'http://nas.local:4333', true],
    ['docker-vm:4333', 'http://docker-vm:4333', true],
    ['car.example.com', 'https://car.example.com', false],
    ['  https://car.example.com/  ', 'https://car.example.com', false],
    ['https://example.com/glovebox/', 'https://example.com/glovebox', false]
  ])('reads %s', (input, url, insecure) => {
    expect(parseServerAddress(input)).toEqual({ ok: true, url, insecure });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['ftp://example.com', 'invalid'],
    ['javascript:alert(1)', 'invalid'],
    ['https://user:secret@example.com', 'invalid'],
    ['http://', 'invalid'],
    ['two words', 'invalid'],
    ['http://car.example.com', 'insecure-public'],
    ['http://172.32.0.1', 'insecure-public'],
    ['http://8.8.8.8', 'insecure-public']
  ])('refuses %j as %s', (input, reason) => {
    expect(parseServerAddress(input)).toEqual({ ok: false, reason });
  });

  it('only accepts the health reply of a Glovebox server', () => {
    expect(healthUrl('http://nas.local:4333')).toBe('http://nas.local:4333/api/health');
    const good = { status: 'ok', message: 'SvelteKit consolidation API is working' };
    expect(isHealthReply(200, good)).toBe(true);
    expect(isHealthReply(200, JSON.stringify(good))).toBe(true);
    expect(isHealthReply(404, good)).toBe(false);
    expect(isHealthReply(200, '<html></html>')).toBe(false);
  });
});
