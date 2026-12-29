// Sign-in code SMS, per language. Kept short so it fits one SMS part.
export type Lang = 'en' | 'tw' | 'ga' | 'fat' | 'ee';

const TEXT: Record<Lang, string | null> = {
  en: 'Your Rent Alert code is {code}. Never share it, not even with a landlord.',
  // DRAFT: check with a native speaker before launch.
  tw: 'Wo Rent Alert code ne {code}. Mma obiara, efie wura mpo.',
  ga: null,
  fat: null,
  ee: null,
};

export function smsCode(lang: Lang, code: string): string {
  return (TEXT[lang] ?? TEXT.en ?? '').replace('{code}', code);
}

export const SMS_TEXT = TEXT;
