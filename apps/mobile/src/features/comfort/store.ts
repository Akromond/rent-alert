import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { deviceLanguage, normalizeAvailableLang, type AvailableLang } from '@/i18n/languages';

export const TEXT_SCALES = [1, 1.15, 1.3] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

export type ComfortSettings = {
  /** Language for every word on screen, spoken help and alerts. */
  language: AvailableLang;
  textScale: TextScale;
  /** Bigger buttons with words, fewer details. */
  simpleView: boolean;
  /** Read each place aloud when it opens, and offer Listen buttons everywhere. */
  readAloud: boolean;
  /** Spoken alerts when passing a place (in addition to the notification). */
  voiceAlerts: boolean;
  /** Fewer moving parts. The phone's own reduce-motion setting is always respected too. */
  calmMotion: boolean;
  /** First-run flow finished. */
  onboarded: boolean;
};

type ComfortState = ComfortSettings & {
  hydrated: boolean;
  update: (patch: Partial<ComfortSettings>) => void;
};

export const COMFORT_STORAGE_KEY = 'rent-alert.comfort';

const defaults: ComfortSettings = {
  language: deviceLanguage(),
  textScale: 1,
  simpleView: false,
  readAloud: false,
  voiceAlerts: true,
  calmMotion: false,
  onboarded: false,
};

export const useComfort = create<ComfortState>()(
  persist(
    (set): ComfortState => ({
      ...defaults,
      hydrated: false,
      update: (patch) =>
        set({
          ...patch,
          ...(patch.language ? { language: normalizeAvailableLang(patch.language) } : {}),
        }),
    }),
    {
      name: COMFORT_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ hydrated: _h, update: _u, ...settings }) => settings,
      onRehydrateStorage: () => (state) =>
        useComfort.setState({
          hydrated: true,
          language: normalizeAvailableLang(state?.language),
        }),
    },
  ),
);

/**
 * Background tasks (alerts) run without React. They read the saved settings straight
 * from storage so a spoken alert uses the person's language even when the app is closed.
 */
export async function readComfortSnapshot(): Promise<ComfortSettings> {
  try {
    const raw = await AsyncStorage.getItem(COMFORT_STORAGE_KEY);
    const state = raw ? (JSON.parse(raw) as { state?: Partial<ComfortSettings> }).state : undefined;
    const merged = { ...defaults, ...state };
    merged.language = normalizeAvailableLang(merged.language);
    return merged;
  } catch {
    return defaults;
  }
}
