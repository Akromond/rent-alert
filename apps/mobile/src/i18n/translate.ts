import { ee } from './ee';
import { en } from './en';
import { fat } from './fat';
import { ga } from './ga';
import type { Lang } from './language-config';
import { tw } from './tw';
import type { Dictionary, PartialDictionary, Plural } from './types';

export type { Dictionary, PartialDictionary, Plural } from './types';

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : T[K] extends Plural ? K : Join<K, Paths<T[K]>>;
}[keyof T & string];

export type TKey = Paths<Dictionary>;
export type TParams = Record<string, string | number | null | undefined>;

const DICTS: Record<Lang, PartialDictionary> = { en, tw, fat, ga, ee };

function lookup(dict: unknown, key: string): unknown {
  let node: unknown = dict;
  for (const part of key.split('.')) {
    if (node == null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

function pick(value: unknown, params?: TParams): string | undefined {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'other' in value) {
    const plural = value as Partial<Plural>;
    return Number(params?.count) === 1 ? (plural.one ?? plural.other) : plural.other;
  }
  return undefined;
}

export function translate(lang: Lang, key: TKey, params?: TParams): string {
  const text = pick(lookup(DICTS[lang], key), params) ?? pick(lookup(en, key), params) ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === null || value === undefined ? match : String(value);
  });
}

/** True when the key has a real translation in this language (not the English fallback). */
export function hasTranslation(lang: Lang, key: TKey): boolean {
  return lang === 'en' || pick(lookup(DICTS[lang], key)) !== undefined;
}

function leaves(node: unknown, prefix = ''): string[] {
  if (typeof node === 'string') return [prefix];
  if (!node || typeof node !== 'object') return [];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) => leaves(value, prefix ? `${prefix}.${key}` : key));
}
const ALL_KEYS = leaves(en);

/** Share of the app's sentences translated into `lang` (1 for English). */
export function coverage(lang: Lang): number {
  if (lang === 'en') return 1;
  const have = new Set(leaves(DICTS[lang]));
  return ALL_KEYS.filter((key) => have.has(key)).length / ALL_KEYS.length;
}

export function missingTranslationKeys(lang: Lang): string[] {
  const have = new Set(leaves(DICTS[lang]));
  return ALL_KEYS.filter((key) => !have.has(key));
}

export function translationDictionary(lang: Lang): PartialDictionary {
  return DICTS[lang];
}
