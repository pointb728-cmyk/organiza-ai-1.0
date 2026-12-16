// Web preview: phone notifications are not available. Same API, no-ops.
import type { ReminderItem } from "@/src/db/queries";

export const NOTIFICATIONS_SUPPORTED = false;
export const REMINDER_HOUR = 9;

export interface PermissionState {
  granted: boolean;
  canAskAgain: boolean;
}

export async function getPermissionState(): Promise<PermissionState> {
  return { granted: false, canAskAgain: false };
}

export async function requestPermission(): Promise<PermissionState> {
  return { granted: false, canAskAgain: false };
}

export async function cancelAllReminders(): Promise<void> {}

export async function scheduleDueReminders(_items: ReminderItem[]): Promise<number> {
  return 0;
}

export async function sendTestReminder(): Promise<void> {}
