import { useCallback } from 'react';
import { useComfort } from '@/features/comfort/store';
import type { Lang } from './languages';
import { translate, type TKey, type TParams } from './translate';

export * from './translate';

export function useLanguage(): Lang {
  return useComfort((s) => s.language);
}

export function useT() {
  const lang = useLanguage();
  return useCallback((key: TKey, params?: TParams) => translate(lang, key, params), [lang]);
}

