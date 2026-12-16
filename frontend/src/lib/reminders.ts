import { storage } from "@/src/utils/storage";
import { getDb } from "@/src/db/schema";
import { getReminderItems } from "@/src/db/queries";
import {
  NOTIFICATIONS_SUPPORTED,
  cancelAllReminders,
  getPermissionState,
  scheduleDueReminders,
} from "./notifications";

export const REMINDERS_KEY = "due_reminders_enabled";

export async function getRemindersEnabled(): Promise<boolean> {
  return !!(await storage.getItem(REMINDERS_KEY, false));
}

export async function setRemindersEnabled(v: boolean): Promise<void> {
  await storage.setItem(REMINDERS_KEY, v);
}

/** Re-schedules every "vence amanhã" alert from the local database. Safe to call often. */
export async function syncReminders(): Promise<number> {
  if (!NOTIFICATIONS_SUPPORTED) return 0;
  try {
    const enabled = await getRemindersEnabled();
    const perm = await getPermissionState();
    if (!enabled || !perm.granted) {
      if (perm.granted) await cancelAllReminders();
      return 0;
    }
    return await scheduleDueReminders(await getReminderItems(await getDb()));
  } catch {
    return 0;
  }
}
