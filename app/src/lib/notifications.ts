import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { translate } from '@/i18n';
import type { Lang, Session } from '@/types';

// Local notifications only: they are scheduled on the phone, need no server and work offline.
// Every call is wrapped in try/catch so the demo never crashes if a device blocks notifications.

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // ignore
}

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('parking', {
        name: 'Parking reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

export function warnMs(s: Pick<Session, 'startedAt' | 'endsAt'>): number {
  return Math.min(10 * 60 * 1000, (s.endsAt - s.startedAt) / 2);
}

async function at(ts: number, title: string, body: string, sessionId: string): Promise<string | null> {
  if (ts <= Date.now() + 1000) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true, data: { sessionId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(ts),
        channelId: 'parking',
      },
    });
  } catch {
    return null;
  }
}

/** offset = demo clock offset, so "skip time" in the demo tools still lines up. */
export async function scheduleForSession(
  s: Session,
  offset: number,
  lang: Lang,
  bayLabel: string,
): Promise<string[]> {
  const ok = await ensureNotificationPermission();
  if (!ok) return [];
  const vars = { bay: bayLabel, plate: s.plate };
  const warn = await at(
    s.endsAt - warnMs(s) - offset,
    translate(lang, 'notifWarnTitle', vars),
    translate(lang, 'notifWarnBody', vars),
    s.id,
  );
  const end = await at(
    s.endsAt - offset,
    translate(lang, 'notifEndTitle', vars),
    translate(lang, 'notifEndBody', vars),
    s.id,
  );
  return [warn, end].filter((x): x is string => !!x);
}

export async function cancelIds(ids?: string[]): Promise<void> {
  if (!ids) return;
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // ignore
    }
  }
}

export async function cancelAll(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}
