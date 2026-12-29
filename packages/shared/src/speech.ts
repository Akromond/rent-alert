export type SpeechLang = 'en' | 'tw' | 'fat' | 'ga' | 'ee';

/** Word for the currency when spoken. Check the local words during translation review. */
export const CEDIS_WORD: Record<SpeechLang, string> = { en: 'cedis', tw: 'sidi', fat: 'sidi', ga: 'sidi', ee: 'sidi' };

/** "₵1,300" and "₵1.3k" are read as "1300 cedis" so every voice says the amount clearly. */
export function forSpeech(text: string, lang: SpeechLang): string {
  return text.replace(/₵\s?(\d[\d,]*(?:\.\d+)?)(?:\s?([km])\b)?/gi, (_m, num: string, unit?: string) => {
    let n = Number(num.replace(/,/g, ''));
    if (unit?.toLowerCase() === 'k') n *= 1_000;
    if (unit?.toLowerCase() === 'm') n *= 1_000_000;
    return `${Math.round(n)} ${CEDIS_WORD[lang]}`;
  });
}
