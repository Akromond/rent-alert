import Constants from 'expo-constants';
import * as Device from 'expo-device';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
  addNotificationResponseReceivedListener,
  getExpoPushTokenAsync,
  getLastNotificationResponse,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { translate } from '@/i18n';
import { AVAILABLE_LANGUAGES, type Lang } from '@/i18n/languages';
import { supabase } from '@/lib/supabase';

/**
 * Alert sounds are short recordings bundled in the app (assets/sounds/alert_<lang>.wav):
 * a chime followed by "A place for rent is near you" in each language. On Android the
 * sound belongs to the channel, so there is one alert channel per language.
 */
export const alertChannel = (lang: Lang) => `alerts-${lang}`;
export const alertSound = (lang: Lang) => `alert_${lang}.wav`;
export const DRIVING_CHANNEL = 'driving';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensureChannels(lang: Lang) {
  if (Platform.OS !== 'android') return;
  // Channels are cosmetic metadata for alert sounds. Expo Go's channel manager
  // rejects every call with a NullPointerException, so a failure here must never
  // surface as an unhandled rejection; development builds set them for real.
  for (const l of AVAILABLE_LANGUAGES) {
    await setNotificationChannelAsync(alertChannel(l.code), {
      name: `${translate(lang, 'notify.channelAlerts')} (${l.name})`,
      importance: AndroidImportance.HIGH,
      sound: alertSound(l.code),
      vibrationPattern: [0, 220, 140, 220],
      lightColor: '#F2B33D',
      lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    }).catch(() => {});
  }
  await setNotificationChannelAsync('messages', {
    name: translate(lang, 'notify.channelMessages'),
    importance: AndroidImportance.HIGH,
    sound: 'default',
  }).catch(() => {});
  await setNotificationChannelAsync('account', {
    name: translate(lang, 'common.appName'),
    importance: AndroidImportance.DEFAULT,
  }).catch(() => {});
  await setNotificationChannelAsync(DRIVING_CHANNEL, {
    name: translate(lang, 'notify.channelDriving'),
    importance: AndroidImportance.LOW,
    sound: null,
  }).catch(() => {});
}

export async function notificationsAllowed(): Promise<boolean> {
  const { granted } = await getPermissionsAsync();
  return granted;
}

export async function requestNotifications(): Promise<boolean> {
  const current = await getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await requestPermissionsAsync();
  return next.granted;
}

/** Register this phone for server pushes (messages, viewings, saved searches). */
export async function registerPushToken() {
  if (!Device.isDevice || !(await notificationsAllowed())) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return; // Set EAS_PROJECT_ID to enable pushes.
  try {
    const { data: token } = await getExpoPushTokenAsync({ projectId });
    await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  } catch {
    // Retried next launch.
  }
}

/** Show a notification right now (used by the on-device alert engine). */
export async function showLocalAlert(input: { title: string; body: string; url: string; lang: Lang; data?: Record<string, unknown> }) {
  await scheduleNotificationAsync({
    content: {
      title: input.title,
      body: input.body,
      data: { url: input.url, ...input.data },
      sound: alertSound(input.lang),
      color: '#B84F2A',
    },
    trigger: Platform.OS === 'android' ? { channelId: alertChannel(input.lang) } : null,
  });
}

/** Turn a notification's rentalert:// link into an in-app route. */
export function routeFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  const path = url.replace(/^rentalert(-[a-z]+)?:\/\//, '/');
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/listing/') || path.startsWith('/chat/') || path.startsWith('/landlord') || path === '/viewings') return path;
  return null;
}

/** Opens the right screen when someone taps a notification (also on cold start). */
export function listenForTaps(onAlertOpened?: (data: Record<string, unknown>) => void) {
  const open = (response: import('expo-notifications').NotificationResponse | null) => {
    if (!response) return;
    const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;
    const route = routeFromUrl(typeof data.url === 'string' ? data.url : undefined);
    if (data.kind === 'proximity') onAlertOpened?.(data);
    if (route) router.push(route as never);
  };
  open(getLastNotificationResponse());
  const sub = addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}
