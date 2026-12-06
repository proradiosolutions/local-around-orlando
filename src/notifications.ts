import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { EAS_PROJECT_ID, FEED_URL } from './config';
import type { Topic } from './prefs';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let cachedToken: string | null = null;

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Local Around Orlando',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#11E8C0',
    });
  }
}

/** Ask permission (if needed) and return the Expo push token, or null. */
export async function getPushToken(ask: boolean): Promise<string | null> {
  if (cachedToken) return cachedToken;
  if (!Device.isDevice) return null; // simulators can't receive push
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  try {
    const t = await Notifications.getExpoPushTokenAsync(EAS_PROJECT_ID ? { projectId: EAS_PROJECT_ID } : undefined);
    cachedToken = t.data;
    return cachedToken;
  } catch {
    return null;
  }
}

export async function syncPush(opts: { enabled: boolean; area: string; topics: Topic[]; ask: boolean }): Promise<boolean> {
  if (!FEED_URL) return false;
  const token = await getPushToken(opts.enabled && opts.ask);
  if (!token) return false;
  const path = opts.enabled && opts.topics.length ? '/v1/push/register' : '/v1/push/unregister';
  try {
    const res = await fetch(FEED_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        areas: opts.area === 'all' ? [] : [opts.area],
        topics: opts.topics,
        platform: Platform.OS,
      }),
    });
    return res.ok && opts.enabled;
  } catch {
    return false;
  }
}

/** Where a tapped notification should open. */
export function routeFor(data: Record<string, unknown> | undefined): string | null {
  if (!data) return null;
  const id = typeof data.id === 'string' ? data.id : '';
  switch (data.type) {
    case 'event':
      return id ? `/event/${id}` : '/events';
    case 'events':
      return '/events';
    case 'weekend':
      return '/events?range=weekend';
    case 'special':
      return id ? `/special/${id}` : '/deals';
    case 'specials':
      return '/deals';
    case 'home':
      return '/';
    default:
      return null;
  }
}
