/**
 * Web shim for expo-notifications, which has no native implementation in the browser.
 * metro.config.js resolves 'expo-notifications' here when bundling for web; native
 * builds always use the real package.
 *
 * Push tokens, channels and notification taps have no browser equivalent; local
 * alerts use the browser Notification API when the site has permission.
 */

type PermissionShape = {
  granted: boolean;
  status: 'granted' | 'denied' | 'undetermined';
  canAskAgain: boolean;
  expires: string;
};

const notificationCtor = (): any => (globalThis as any).Notification;

export const AndroidImportance = { NONE: 0, MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4, MAX: 5 } as const;
export const AndroidNotificationVisibility = { UNKNOWN: 0, NONE: -1, PRIVATE: 0, PUBLIC: 1, SECRET: -2 } as const;

export function setNotificationHandler(_handler: unknown): void {}

export async function setNotificationChannelAsync(_channelId: string, _channel: unknown): Promise<void> {}

export async function getPermissionsAsync(): Promise<PermissionShape> {
  const NotificationCtor = notificationCtor();
  if (!NotificationCtor) return { granted: false, status: 'denied', canAskAgain: false, expires: 'never' };
  const state: 'granted' | 'denied' | 'undetermined' =
    NotificationCtor.permission === 'granted' ? 'granted' : NotificationCtor.permission === 'denied' ? 'denied' : 'undetermined';
  return { granted: state === 'granted', status: state, canAskAgain: state !== 'denied', expires: 'never' };
}

export async function requestPermissionsAsync(): Promise<PermissionShape> {
  const NotificationCtor = notificationCtor();
  if (!NotificationCtor || typeof NotificationCtor.requestPermission !== 'function') {
    return { granted: false, status: 'denied', canAskAgain: false, expires: 'never' };
  }
  try {
    const result: string = await NotificationCtor.requestPermission();
    const state: 'granted' | 'denied' | 'undetermined' =
      result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'undetermined';
    return { granted: state === 'granted', status: state, canAskAgain: state !== 'denied', expires: 'never' };
  } catch {
    return { granted: false, status: 'denied', canAskAgain: false, expires: 'never' };
  }
}

export async function getExpoPushTokenAsync(_options?: unknown): Promise<{ data: string | null; type: string }> {
  return { data: null, type: 'web' };
}

export async function scheduleNotificationAsync(input?: {
  content?: { title?: string; body?: string } | null;
  requestId?: string;
}): Promise<string | null> {
  const NotificationCtor = notificationCtor();
  if (NotificationCtor && NotificationCtor.permission === 'granted' && input?.content) {
    try {
      void new NotificationCtor(input.content.title ?? 'Rent Alert', { body: input.content.body ?? '' });
    } catch {
      // Some browsers only allow notifications through a service worker.
    }
  }
  return input?.requestId ?? null;
}

export function getLastNotificationResponse(): null {
  return null;
}

export function addNotificationResponseReceivedListener(_callback: unknown): { remove: () => void } {
  return { remove: () => {} };
}