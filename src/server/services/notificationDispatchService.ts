import type {
  GotifyProviderConfig,
  NotificationChannel,
  NotificationProviderWithParsedConfig,
  WebhookProviderConfig
} from '$lib/domain/notification-provider';
import { serverEnv } from '$lib/config/env.server';
import type { Notification } from '$lib/domain/notification';
import logger from '$server/config/logger';
import { db } from '$server/db';
import * as schema from '$server/db/schema';
import { inArray } from 'drizzle-orm';

import {
  generateHtmlDigest,
  generatePlainTextDigest,
  groupNotifications
} from './emailTemplateService';
import { sendEmail } from './emailNotificationService';
import { buildWebhookHeaders } from './notification-provider-http.helper';
import {
  sendDiscordNotification,
  parseNotificationColors,
  type NotificationColors
} from './discordNotificationService';
import { toDispatchNotifications, type DispatchNotification } from './notification-payload.helper';
import { getEnabledProvidersForChannels } from './notificationProviderService';
import {
  getActiveNotificationsForChannels,
  getPendingNotificationsForChannels
} from './notificationService';
import { getAppConfigByKey } from './configService';
import { getInspectionName } from './inspection-name.helper';

type DispatchResult = {
  providerId: string;
  providerName: string;
  providerType: string;
  success: boolean;
  error?: string;
  notificationCount: number;
};

async function sendWebhookNotification(
  provider: NotificationProviderWithParsedConfig,
  notifications: DispatchNotification[]
): Promise<DispatchResult> {
  const config = provider.config as WebhookProviderConfig;

  try {
    const response = await fetch(config.url, {
      method: config.method,
      headers: buildWebhookHeaders(config),
      body: JSON.stringify({
        title: 'Glovebox Notifications',
        notificationCount: notifications.length,
        notifications,
        timestamp: new Date().toISOString()
      })
    });

    if (!response.ok) {
      return {
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type,
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
        notificationCount: notifications.length
      };
    }

    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: true,
      notificationCount: notifications.length
    };
  } catch (error) {
    const err = error as Error;
    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: false,
      error: err.message,
      notificationCount: notifications.length
    };
  }
}

async function sendGotifyNotification(
  provider: NotificationProviderWithParsedConfig,
  notifications: Notification[],
  inspectionName: string
): Promise<DispatchResult> {
  const config = provider.config as GotifyProviderConfig;
  const groups = groupNotifications(notifications, inspectionName);

  try {
    const response = await fetch(`${config.serverUrl}/message?token=${config.appToken}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: `Glovebox Notification Summary`,
        message: generatePlainTextDigest(groups, notifications.length),
        priority: config.priority
      })
    });

    if (!response.ok) {
      return {
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type,
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
        notificationCount: notifications.length
      };
    }

    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: true,
      notificationCount: notifications.length
    };
  } catch (error) {
    const err = error as Error;
    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: false,
      error: err.message,
      notificationCount: notifications.length
    };
  }
}

async function loadNotificationColors(): Promise<Partial<NotificationColors>> {
  try {
    const [reminder, alert, information] = await Promise.all([
      getAppConfigByKey('colorReminder'),
      getAppConfigByKey('colorAlert'),
      getAppConfigByKey('colorInformation')
    ]);
    return parseNotificationColors(
      reminder.data?.value,
      alert.data?.value,
      information.data?.value
    );
  } catch {
    return {};
  }
}

async function sendNotificationsToProvider(
  provider: NotificationProviderWithParsedConfig,
  notifications: Notification[],
  dispatchNotifications: DispatchNotification[],
  colors: Partial<NotificationColors>,
  inspectionName: string
): Promise<DispatchResult> {
  if (notifications.length === 0) {
    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: true,
      notificationCount: 0
    };
  }

  if (provider.type === 'email') {
    const groups = groupNotifications(notifications, inspectionName);
    const result = await sendEmail({
      providerId: provider.id,
      subject: `Glovebox: ${notifications.length} pending notification${notifications.length === 1 ? '' : 's'}`,
      text: generatePlainTextDigest(groups, notifications.length),
      html: generateHtmlDigest(groups, notifications.length)
    });

    return {
      providerId: provider.id,
      providerName: provider.name,
      providerType: provider.type,
      success: result.success,
      error: result.error,
      notificationCount: notifications.length
    };
  }

  if (provider.type === 'webhook') {
    return sendWebhookNotification(provider, dispatchNotifications);
  }

  if (provider.type === 'gotify') {
    return sendGotifyNotification(provider, notifications, inspectionName);
  }

  if (provider.type === 'discord') {
    return sendDiscordNotification(
      provider,
      dispatchNotifications,
      serverEnv.DISCORD_WEBHOOK_URL,
      inspectionName,
      colors
    );
  }

  return {
    providerId: provider.id,
    providerName: provider.name,
    providerType: provider.type,
    success: false,
    error: `Unsupported provider type: ${provider.type}`,
    notificationCount: notifications.length
  };
}

async function dispatchNotifications(useAllNotifications: boolean): Promise<{
  success: boolean;
  notificationCount: number;
  providerCount: number;
  results: DispatchResult[];
}> {
  const providers = await getEnabledProvidersForChannels([
    'reminder',
    'alert',
    'information'
  ] as NotificationChannel[]);

  if (providers.length === 0) {
    return {
      success: true,
      notificationCount: 0,
      providerCount: 0,
      results: []
    };
  }

  const channels = Array.from(new Set(providers.flatMap((provider) => provider.channels)));
  const notificationResult = useAllNotifications
    ? await getActiveNotificationsForChannels(channels)
    : await getPendingNotificationsForChannels(channels);
  const allNotifications = (notificationResult.data ?? []) as Notification[];

  const [allDispatchNotifications, colors, inspectionName] = await Promise.all([
    toDispatchNotifications(allNotifications),
    loadNotificationColors(),
    getInspectionName()
  ]);

  const providerNotificationMap = new Map<string, Notification[]>();
  const results = await Promise.all(
    providers.map((provider) => {
      const providerNotifications = allNotifications.filter((n) =>
        provider.channels.includes(n.channel)
      );
      const providerDispatchNotifications = allDispatchNotifications.filter((n) =>
        provider.channels.includes(n.channel as NotificationChannel)
      );
      providerNotificationMap.set(provider.id, providerNotifications);

      return sendNotificationsToProvider(
        provider,
        providerNotifications,
        providerDispatchNotifications,
        colors,
        inspectionName
      );
    })
  );

  results.forEach((result) => {
    if (result.success) {
      logger.info('Notification dispatch completed', result);
    } else {
      logger.error('Notification dispatch failed', result);
    }
  });

  const sentIds = new Set<string>();
  for (const result of results) {
    if (result.success) {
      for (const n of providerNotificationMap.get(result.providerId) ?? []) {
        sentIds.add(n.id);
      }
    }
  }

  if (sentIds.size > 0) {
    await db
      .update(schema.notificationTable)
      .set({ sentAt: new Date().toISOString() })
      .where(inArray(schema.notificationTable.id, Array.from(sentIds)));
  }

  return {
    success: results.every((result) => result.success),
    notificationCount: allNotifications.length,
    providerCount: providers.length,
    results
  };
}

export async function dispatchScheduledNotifications(): Promise<{
  success: boolean;
  notificationCount: number;
  providerCount: number;
  results: DispatchResult[];
}> {
  return dispatchNotifications(false);
}

export async function dispatchAllNotificationsToEnabledProviders(): Promise<{
  success: boolean;
  notificationCount: number;
  providerCount: number;
  results: DispatchResult[];
}> {
  return dispatchNotifications(true);
}
