import { getLocales } from 'expo-localization';
import {
  LANGUAGE_OPTIONS,
  normalizeAvailableLang,
  type AvailableLang,
} from './language-config';

export { AVAILABLE_LANG_CODES, isAvailableLang, isLang, LANG_CODES, normalizeAvailableLang } from './language-config';
export type { AvailableLang, Lang } from './language-config';

/** All known languages. `available` means the complete UI dictionary is present. */
export const LANGUAGES = LANGUAGE_OPTIONS;
export const AVAILABLE_LANGUAGES = LANGUAGE_OPTIONS.filter((language) => language.available);

/** Best available first guess from the phone's own language list; English otherwise. */
export function deviceLanguage(): AvailableLang {
  for (const locale of getLocales()) {
    const code = (locale.languageCode ?? '').toLowerCase();
    if (code === 'tw' || code === 'ak' || code === 'twi') return 'tw';
    if (code === 'fat') return 'fat';
    if (code === 'ga' || code === 'gaa') return 'ga';
    if (code === 'ee') return 'ee';
    if (code === 'en') return 'en';
  }
  return normalizeAvailableLang('en');
}

