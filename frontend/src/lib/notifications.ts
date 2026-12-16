// Native (Android/iOS): local scheduled notifications. No server, no internet.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import dayjs from "dayjs";
import type { ReminderItem } from "@/src/db/queries";
import { formatBRL } from "./money";

export const NOTIFICATIONS_SUPPORTED = true;
const CHANNEL_ID = "vencimentos";
/** Hour of the day (local time) for the "vence amanhã" alert. */
export const REMINDER_HOUR = 9;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface PermissionState {
  granted: boolean;
  canAskAgain: boolean;
}

async function ensureChannel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Vencimentos",
      description: "Aviso um dia antes de cada conta vencer",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function getPermissionState(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  return { granted: p.granted, canAskAgain: p.canAskAgain };
}

export async function requestPermission(): Promise<PermissionState> {
  await ensureChannel();
  const p = await Notifications.requestPermissionsAsync();
  return { granted: p.granted, canAskAgain: p.canAskAgain };
}

export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Replaces all scheduled alerts with one per bill, at REMINDER_HOUR on the day before it is due. */
export async function scheduleDueReminders(items: ReminderItem[]): Promise<number> {
  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = dayjs();
  let count = 0;
  // iOS keeps at most 64 pending alerts: keep the nearest ones
  const nearest = [...items].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 60);
  for (const it of nearest) {
    let at = dayjs(it.date).subtract(1, "day").hour(REMINDER_HOUR).minute(0).second(0);
    // Reminder slot already passed today (bill is due tomorrow and it is past 09:00):
    // still notify a few minutes from now instead of dropping the alert.
    if (!at.isAfter(now.add(1, "minute"))) at = now.add(2, "minutes");
    await Notifications.scheduleNotificationAsync({
      identifier: it.id,
      content: {
        title: "Conta vence amanhã",
        body: `${it.name} · ${formatBRL(it.amount)} vence em ${dayjs(it.date).format("DD/MM")}`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at.toDate(), channelId: CHANNEL_ID },
    });
    count++;
  }
  return count;
}

export async function sendTestReminder(): Promise<void> {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: "Organiza AI", body: "Assim chegará o aviso um dia antes de cada vencimento." },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL_ID },
  });
}
