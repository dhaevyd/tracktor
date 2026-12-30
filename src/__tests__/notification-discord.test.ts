import { afterEach, describe, expect, it, vi } from 'vitest';

import { sendDiscordNotification } from '$server/services/discordNotificationService';

const provider = {
  id: 'discord-1',
  name: 'Discord',
  type: 'discord',
  enabled: true,
  channels: ['alert'],
  config: {}
} as any;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Discord expiry notification payload', () => {
  it('labels Road Tax and inspection expiry alerts clearly', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const result = await sendDiscordNotification(
      provider,
      [
        {
          id: 'road-tax-notification',
          vehicleName: 'Volkswagen Passat',
          type: 'roadTax',
          channel: 'alert',
          message: 'Road tax TAX-1 expires in 10 days',
          dueDate: '2026-08-01T00:00:00.000Z'
        },
        {
          id: 'nct-notification',
          vehicleName: 'Volkswagen Passat',
          type: 'nct',
          channel: 'alert',
          message: 'NCT certificate NCT-1 expires in 11 days',
          dueDate: '2026-08-02T00:00:00.000Z'
        }
      ],
      'https://discord.invalid/webhook',
      'MOT'
    );

    expect(result.success).toBe(true);
    const request = fetchMock.mock.calls[0]?.[1];
    const payload = JSON.parse(String(request?.body));
    expect(payload.embeds[0].fields).toEqual([
      expect.objectContaining({ name: 'Volkswagen Passat — Road Tax' }),
      expect.objectContaining({ name: 'Volkswagen Passat — MOT' })
    ]);
  });
});
