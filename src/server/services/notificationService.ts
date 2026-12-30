import type { ApiResponse } from '$lib';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_SOURCES,
  NOTIFICATION_TYPES
} from '$lib/domain/notification';
import type { OptionalFeature } from '$lib/domain/features';
import { latestNct } from '$lib/domain/nct';
import { format } from 'date-fns';
import { and, eq, inArray } from 'drizzle-orm';

import { db } from '$server/db';
import * as schema from '$server/db/schema';
import {
  formatExpiryMessage,
  formatReminderMessage,
  getDaysUntil,
  isReminderAvailable,
  sortNotificationsByDueDate,
  type GeneratedNotification
} from './notification-service.helper';
import { createFailureResponse, createSuccessResponse } from './service-response.helper';
import { getAppConfigByKey } from './configService';
import { getInspectionName } from './inspection-name.helper';

type NotificationType = keyof typeof NOTIFICATION_TYPES;
type NotificationSource = keyof typeof NOTIFICATION_SOURCES;
type NotificationChannel = keyof typeof NOTIFICATION_CHANNELS;

const CHANNEL_BY_TYPE: Record<NotificationType, NotificationChannel> = {
  reminder: 'reminder',
  alert: 'alert',
  maintenance: 'information',
  insurance: 'alert',
  pollution: 'alert',
  roadTax: 'alert',
  nct: 'alert',
  registration: 'alert',
  information: 'information'
};

async function buildReminderNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const reminders = await db.query.reminderTable.findMany({
    where: (reminder, { and, eq }) =>
      and(eq(reminder.vehicleId, vehicleId), eq(reminder.isCompleted, false))
  });

  return reminders
    .filter((reminder) => isReminderAvailable(new Date(reminder.dueDate), reminder.remindSchedule))
    .map((reminder) => {
      const dueDate = new Date(reminder.dueDate);

      return {
        vehicleId,
        type: 'reminder',
        channel: CHANNEL_BY_TYPE.reminder,
        message: formatReminderMessage(
          reminder.type,
          reminder.note,
          dueDate,
          reminder.customReason
        ),
        source: 'system',
        dueDate: dueDate.toISOString(),
        notificationKey: `reminder:${reminder.id}:${reminder.remindSchedule}`
      };
    });
}

async function buildInsuranceNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const policies = await db.query.insuranceTable.findMany({
    where: (insurance, { eq }) => eq(insurance.vehicleId, vehicleId)
  });

  return policies
    .filter((policy) => policy.endDate && !policy.isCompleted)
    .flatMap((policy) => {
      const expiryDate = new Date(policy.endDate!);
      const daysUntilExpiry = getDaysUntil(expiryDate);

      if (daysUntilExpiry > 30) {
        return [];
      }

      return {
        vehicleId,
        type: 'insurance' as const,
        channel: CHANNEL_BY_TYPE.insurance,
        message: formatExpiryMessage('Insurance policy', policy.policyNumber, daysUntilExpiry),
        source: 'system' as const,
        dueDate: expiryDate.toISOString(),
        notificationKey: `insurance:${policy.id}:${policy.endDate}`
      };
    });
}

async function buildPuccNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const certificates = await db.query.pollutionCertificateTable.findMany({
    where: (certificate, { eq }) => eq(certificate.vehicleId, vehicleId)
  });

  return certificates
    .filter((certificate) => certificate.expiryDate && !certificate.isCompleted)
    .flatMap((certificate) => {
      const expiryDate = new Date(certificate.expiryDate!);
      const daysUntilExpiry = getDaysUntil(expiryDate);

      if (daysUntilExpiry > 30) {
        return [];
      }

      return {
        vehicleId,
        type: 'pollution' as const,
        channel: CHANNEL_BY_TYPE.pollution,
        message: formatExpiryMessage(
          'PUCC certificate',
          certificate.certificateNumber,
          daysUntilExpiry
        ),
        source: 'system' as const,
        dueDate: expiryDate.toISOString(),
        notificationKey: `pollution:${certificate.id}:${certificate.expiryDate}`
      };
    });
}

async function isFeatureEnabled(key: OptionalFeature): Promise<boolean> {
  try {
    const config = await getAppConfigByKey(key);
    return !config.success || config.data?.value !== 'false';
  } catch {
    return true;
  }
}

async function buildRoadTaxNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const records = await db.query.roadTaxTable.findMany({
    where: (record, { eq }) => eq(record.vehicleId, vehicleId)
  });
  const current = records.toSorted((a, b) => b.renewalDate.localeCompare(a.renewalDate))[0];
  if (!current?.expiryDate || current.isCompleted) return [];

  const expiryDate = new Date(current.expiryDate);
  const daysUntilExpiry = getDaysUntil(expiryDate);
  if (daysUntilExpiry > 30) return [];

  return [
    {
      vehicleId,
      type: 'roadTax',
      channel: CHANNEL_BY_TYPE.roadTax,
      message: formatExpiryMessage(
        'Road tax',
        current.referenceNumber || 'record',
        daysUntilExpiry
      ),
      source: 'system',
      dueDate: expiryDate.toISOString(),
      notificationKey: `road-tax:${current.id}:${current.expiryDate}`
    }
  ];
}

/** A calendar day the way this install writes dates. */
async function formatDay(day: Date): Promise<string> {
  try {
    return format(day, (await getAppConfigByKey('dateFormat')).data?.value || 'dd/MM/yyyy');
  } catch {
    return format(day, 'dd/MM/yyyy');
  }
}

async function buildNctNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const records = await db.query.nctTable.findMany({
    where: (record, { eq }) => eq(record.vehicleId, vehicleId)
  });
  const current = latestNct(records);
  if (!current?.expiryDate || current.renewalStatus === 'completed') return [];

  const name = await getInspectionName();
  const booked = current.bookedDate ? new Date(`${current.bookedDate}T00:00:00`) : null;
  const daysUntilTest = booked ? getDaysUntil(booked) : null;
  const about = { vehicleId, type: 'nct', channel: CHANNEL_BY_TYPE.nct, source: 'system' } as const;
  const notifications: GeneratedNotification[] = [];

  const expiryDate = new Date(current.expiryDate);
  const daysUntilExpiry = getDaysUntil(expiryDate);
  if (daysUntilExpiry <= 30) {
    let message = formatExpiryMessage(
      `${name} certificate`,
      current.certificateNumber || 'record',
      daysUntilExpiry
    );
    if (booked) {
      const day = await formatDay(booked);
      message +=
        daysUntilTest! < 0 ? `, test on ${day} has no result yet` : `, test booked for ${day}`;
    }
    notifications.push({
      ...about,
      message,
      dueDate: expiryDate.toISOString(),
      notificationKey: `nct:${current.id}:${current.expiryDate}`
    });
  }

  if (booked && (daysUntilTest === 0 || daysUntilTest === 1)) {
    const at = current.bookedTime ? ` at ${current.bookedTime}` : '';
    const where = current.bookedCentre ? `, ${current.bookedCentre}` : '';
    notifications.push({
      ...about,
      message: `${name} test ${daysUntilTest === 0 ? 'today' : 'tomorrow'}${at}${where}`,
      dueDate: booked.toISOString(),
      notificationKey: `nct-test:${current.id}:${current.bookedDate}`
    });
  }

  return notifications;
}

async function buildAvailableNotifications(vehicleId: string): Promise<GeneratedNotification[]> {
  const vehicle = await db.query.vehicleTable.findFirst({
    where: (vehicles, { eq }) => eq(vehicles.id, vehicleId),
    columns: { hiddenFeatures: true }
  });
  /** Nothing is sent for a tab that is switched off, for everyone or for this vehicle. */
  const whenOn = async (
    feature: OptionalFeature,
    build: (vehicleId: string) => Promise<GeneratedNotification[]>
  ) =>
    vehicle?.hiddenFeatures.includes(feature) || !(await isFeatureEnabled(feature))
      ? []
      : build(vehicleId);

  const [reminders, insurances, puccCertificates, roadTaxes, nctRecords] = await Promise.all([
    buildReminderNotifications(vehicleId),
    whenOn('featureInsurance', buildInsuranceNotifications),
    whenOn('featurePucc', buildPuccNotifications),
    whenOn('featureRoadTax', buildRoadTaxNotifications),
    whenOn('featureNct', buildNctNotifications)
  ]);

  return sortNotificationsByDueDate([
    ...reminders,
    ...insurances,
    ...puccCertificates,
    ...roadTaxes,
    ...nctRecords
  ]);
}

async function removeStaleNotifications(vehicleId: string, activeKeys: Set<string>): Promise<void> {
  const existingNotifications = await db.query.notificationTable.findMany({
    where: (notification, { and, eq }) =>
      and(eq(notification.vehicleId, vehicleId), eq(notification.source, 'system'))
  });

  const staleIds = existingNotifications
    .filter(
      (notification) =>
        !notification.notificationKey || !activeKeys.has(notification.notificationKey)
    )
    .map((notification) => notification.id);

  if (staleIds.length === 0) {
    return;
  }

  await db.delete(schema.notificationTable).where(inArray(schema.notificationTable.id, staleIds));
}

export async function syncVehicleNotifications(vehicleId: string): Promise<void> {
  const availableNotifications = await buildAvailableNotifications(vehicleId);
  const activeKeys = new Set(
    availableNotifications.map((notification) => notification.notificationKey)
  );

  for (const notification of availableNotifications) {
    const existing = await db.query.notificationTable.findFirst({
      where: (record, { and, eq }) =>
        and(
          eq(record.vehicleId, vehicleId),
          eq(record.source, notification.source),
          eq(record.notificationKey, notification.notificationKey)
        )
    });

    if (existing) {
      const contentChanged =
        existing.message !== notification.message || existing.dueDate !== notification.dueDate;
      await db
        .update(schema.notificationTable)
        .set({
          type: notification.type,
          channel: notification.channel,
          message: notification.message,
          dueDate: notification.dueDate,
          ...(contentChanged ? { sentAt: null } : {})
        })
        .where(eq(schema.notificationTable.id, existing.id));
      continue;
    }

    await db.insert(schema.notificationTable).values({
      vehicleId: notification.vehicleId,
      type: notification.type,
      channel: notification.channel,
      message: notification.message,
      source: notification.source,
      dueDate: notification.dueDate,
      notificationKey: notification.notificationKey,
      isRead: false,
      clearedAt: null
    });
  }

  await removeStaleNotifications(vehicleId, activeKeys);
}

export async function syncAllNotifications(): Promise<void> {
  const vehicles = await db.query.vehicleTable.findMany();

  for (const vehicle of vehicles) {
    await syncVehicleNotifications(vehicle.id);
  }
}

export const getNotifications = async (vehicleId: string): Promise<ApiResponse> => {
  await syncVehicleNotifications(vehicleId);

  const notifications = await db.query.notificationTable.findMany({
    where: (notification, { and, eq, isNull }) =>
      and(eq(notification.vehicleId, vehicleId), isNull(notification.clearedAt)),
    orderBy: (notification, { asc, desc }) => [
      asc(notification.isRead),
      asc(notification.dueDate),
      desc(notification.created_at)
    ]
  });

  return createSuccessResponse(notifications);
};

export const getPendingNotificationsForChannels = async (
  channels: NotificationChannel[]
): Promise<ApiResponse> => {
  await syncAllNotifications();

  const notifications = await db.query.notificationTable.findMany({
    where: (notification, { and, eq, inArray, isNull }) =>
      and(
        inArray(notification.channel, channels),
        eq(notification.isRead, false),
        isNull(notification.clearedAt),
        isNull(notification.sentAt)
      ),
    orderBy: (notification, { asc }) => [asc(notification.dueDate), asc(notification.created_at)]
  });

  return createSuccessResponse(notifications);
};

export const getActiveNotificationsForChannels = async (
  channels: NotificationChannel[]
): Promise<ApiResponse> => {
  await syncAllNotifications();

  const notifications = await db.query.notificationTable.findMany({
    where: (notification, { and, inArray, isNull }) =>
      and(inArray(notification.channel, channels), isNull(notification.clearedAt)),
    orderBy: (notification, { asc }) => [asc(notification.dueDate), asc(notification.created_at)]
  });

  return createSuccessResponse(notifications);
};

export const clearNotification = async (notificationId: string): Promise<ApiResponse> => {
  const existingNotification = await db.query.notificationTable.findFirst({
    where: (notification, { eq }) => eq(notification.id, notificationId)
  });

  if (!existingNotification) {
    return createFailureResponse('Notification not found.', null);
  }

  if (existingNotification.channel === 'alert') {
    return createFailureResponse('Alert notifications cannot be cleared.', null);
  }

  const clearedNotifications = await db
    .update(schema.notificationTable)
    .set({ clearedAt: new Date().toISOString() })
    .where(eq(schema.notificationTable.id, notificationId))
    .returning();

  return createSuccessResponse(clearedNotifications[0], 'Notification cleared successfully.');
};

export const markNotificationAsRead = async (notificationId: string): Promise<ApiResponse> => {
  const updatedNotification = await db
    .update(schema.notificationTable)
    .set({ isRead: true })
    .where(eq(schema.notificationTable.id, notificationId))
    .returning();

  if (updatedNotification.length === 0) {
    return createFailureResponse('Notification not found.', null);
  }

  return createSuccessResponse(updatedNotification[0], 'Notification marked as read.');
};

export const markAllNotificationsAsRead = async (vehicleId: string): Promise<ApiResponse> => {
  await syncVehicleNotifications(vehicleId);

  const updatedNotifications = await db
    .update(schema.notificationTable)
    .set({ isRead: true })
    .where(
      and(
        eq(schema.notificationTable.vehicleId, vehicleId),
        eq(schema.notificationTable.isRead, false)
      )
    )
    .returning();

  return createSuccessResponse(updatedNotifications, 'All notifications marked as read.');
};
