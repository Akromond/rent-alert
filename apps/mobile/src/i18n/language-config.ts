export const LANGUAGE_OPTIONS = [
  { code: 'en', name: 'English', english: 'English', available: true, status: 'complete' },
  { code: 'tw', name: 'Twi', english: 'Twi (Asante)', available: true, status: 'draft' },
  { code: 'fat', name: 'Mfantse', english: 'Fante', available: true, status: 'draft' },
  { code: 'ga', name: 'Gã', english: 'Ga', available: true, status: 'draft' },
  { code: 'ee', name: 'Eʋegbe', english: 'Ewe', available: true, status: 'draft' },
] as const;

export type Lang = (typeof LANGUAGE_OPTIONS)[number]['code'];
export type AvailableLang = Lang;

export const LANG_CODES = LANGUAGE_OPTIONS.map((language) => language.code) as readonly Lang[];
export const AVAILABLE_LANG_CODES = LANGUAGE_OPTIONS.filter((language) => language.available).map(
  (language) => language.code,
) as readonly AvailableLang[];

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANG_CODES as readonly string[]).includes(value);
}

export function isAvailableLang(value: unknown): value is AvailableLang {
  return typeof value === 'string' && (AVAILABLE_LANG_CODES as readonly string[]).includes(value);
}

/** Normalize persisted or device language values to a language the app can display fully. */
export function normalizeAvailableLang(value: unknown): AvailableLang {
  return isAvailableLang(value) ? value : 'en';
}
