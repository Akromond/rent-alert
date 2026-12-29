import { forSpeech } from '@rent-alert/shared';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';
import { hasTranslation, translate, useLanguage, type TKey, type TParams } from '@/i18n';
import type { Lang } from '@/i18n/languages';
import { supabase } from '@/lib/supabase';

/**
 * One voice for the whole app.
 *
 * English is spoken by the phone's own voice (works offline). Phones do not ship Twi, Ga,
 * Fante or Ewe voices, so those come from the `speak` Edge Function, which turns a sentence
 * into audio once and caches it. If that is unavailable (offline, not configured), we say
 * the same thing in English rather than staying silent.
 */

let player: AudioPlayer | null = null;
let audioReady = false;
let englishVoice: string | undefined;
let englishVoiceChecked = false;
const localAudio = new Map<string, string | null>();
const listeners = new Set<(speaking: boolean) => void>();

function setSpeaking(speaking: boolean) {
  listeners.forEach((l) => l(speaking));
}

async function prepareAudio() {
  if (audioReady) return;
  audioReady = true;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'duckOthers',
  }).catch(() => {});
}

/** Prefer a West African English voice when the phone has one, then British English. */
async function pickEnglishVoice() {
  if (englishVoiceChecked) return englishVoice;
  englishVoiceChecked = true;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const byLang = (tag: string) => voices.find((v) => v.language?.toLowerCase().replace('_', '-') === tag);
    englishVoice = (byLang('en-gh') ?? byLang('en-ng') ?? byLang('en-gb'))?.identifier;
  } catch {
    englishVoice = undefined;
  }
  return englishVoice;
}

function speakEnglish(text: string) {
  return new Promise<void>((resolve) => {
    void pickEnglishVoice().then((voice) => {
      setSpeaking(true);
      Speech.speak(text, {
        language: 'en-GB',
        voice,
        rate: 0.92,
        onDone: () => { setSpeaking(false); resolve(); },
        onStopped: () => { setSpeaking(false); resolve(); },
        onError: () => { setSpeaking(false); resolve(); },
      });
    });
  });
}

async function localVoiceUrl(text: string, lang: Lang): Promise<string | null> {
  const cacheKey = `${lang}:${text}`;
  if (localAudio.has(cacheKey)) return localAudio.get(cacheKey) ?? null;
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000));
    const request = supabase.functions
      .invoke<{ url: string | null }>('speak', { body: { text, lang } })
      .then(({ data, error }) => (error ? null : (data?.url ?? null)));
    const url = await Promise.race([request, timeout]);
    localAudio.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

function playUrl(url: string) {
  return new Promise<void>((resolve) => {
    player?.remove();
    player = createAudioPlayer({ uri: url });
    setSpeaking(true);
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) {
        sub.remove();
        setSpeaking(false);
        resolve();
      }
    });
    player.play();
  });
}

export async function stopSpeaking() {
  await Speech.stop().catch(() => {});
  player?.pause();
  setSpeaking(false);
}

/**
 * Say a sentence in `lang`. `english` is what to say if the local-language voice
 * cannot be reached.
 */
export async function speakText(text: string, lang: Lang, english?: string) {
  await stopSpeaking();
  await prepareAudio();
  if (lang === 'en') return speakEnglish(forSpeech(text, 'en'));
  const url = await localVoiceUrl(forSpeech(text, lang), lang);
  if (url) return playUrl(url);
  return speakEnglish(forSpeech(english ?? text, 'en'));
}

/** Say a dictionary sentence in the person's language, with English as the fallback. */
export function speakKey(lang: Lang, key: TKey, params?: TParams) {
  const english = translate('en', key, params);
  if (lang !== 'en' && !hasTranslation(lang, key)) return speakText(english, 'en');
  return speakText(translate(lang, key, params), lang, english);
}

/** Several sentences in a row, for example a whole listing summary. */
export async function speakKeys(lang: Lang, parts: { key: TKey; params?: TParams }[]) {
  const local = parts.map((p) => translate(lang, p.key, p.params)).join(' ');
  const english = parts.map((p) => translate('en', p.key, p.params)).join(' ');
  const allTranslated = lang === 'en' || parts.every((p) => hasTranslation(lang, p.key));
  return allTranslated ? speakText(local, lang, english) : speakText(english, 'en');
}

export function useSpeaker() {
  const lang = useLanguage();
  const [speaking, setState] = useState(false);
  useEffect(() => {
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  const say = useCallback((key: TKey, params?: TParams) => speakKey(lang, key, params), [lang]);
  const sayAll = useCallback((parts: { key: TKey; params?: TParams }[]) => speakKeys(lang, parts), [lang]);
  return { say, sayAll, stop: stopSpeaking, speaking, lang };
}
